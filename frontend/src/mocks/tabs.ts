import { ApiError } from '../services/client.ts';
import { getMockActor, requireMockRole, resolveMockApprover } from './auth.ts';
import {
  getMockStore,
  loadHappyPriceMap,
  saveMockStore,
  vnCompactYmd,
  type MockOrderLine,
  type MockStore,
  type MockTab
} from './store.ts';
import type {
  BillLine,
  CompletedBill,
  KitchenTicket,
  ProvisionalBill,
  ShiftRecord,
  VietQrInfo
} from '../types/index.ts';

export function billNoOf(tab: Pick<MockTab, 'id' | 'openedAt'>): string {
  return `HD-${vnCompactYmd(new Date(tab.openedAt))}-${String(tab.id).padStart(4, '0')}`;
}

export function soldMlForKeg(store: MockStore, kegId: number): number {
  const itemsById = new Map(store.menuItems.map((m) => [m.id, m]));
  let total = 0;
  for (const l of store.lines) {
    if (l.kegId !== kegId || (l.lineType !== 'NORMAL' && l.lineType !== 'VOID')) continue;
    const item = itemsById.get(l.menuItemId);
    if (item?.beerVolumeMl) total += l.qty * item.beerVolumeMl;
  }
  return total;
}

export function tabLines(store: MockStore, tabId: number): MockOrderLine[] {
  const roundIds = new Set(store.rounds.filter((r) => r.tabId === tabId).map((r) => r.id));
  return store.lines.filter((l) => roundIds.has(l.roundId));
}

export function tabSubtotal(store: MockStore, tabId: number): number {
  return tabLines(store, tabId).reduce((sum, l) => sum + l.qty * l.unitPrice, 0);
}

function lineStates(lines: MockOrderLine[]) {
  const states = new Map<number, { remainingQty: number; discountAmount: number; netAmount: number }>();
  for (const l of lines) {
    if (l.lineType === 'NORMAL') {
      states.set(l.id, { remainingQty: l.qty, discountAmount: 0, netAmount: l.qty * l.unitPrice });
    }
  }
  for (const l of lines) {
    if (l.lineType === 'NORMAL' || l.refLineId == null) continue;
    const st = states.get(l.refLineId);
    if (!st) continue;
    if (l.lineType === 'VOID') st.remainingQty += l.qty;
    else st.discountAmount += -(l.qty * l.unitPrice);
    st.netAmount += l.qty * l.unitPrice;
  }
  return states;
}

function buildBill(store: MockStore, tab: MockTab) {
  const itemsById = new Map(store.menuItems.map((m) => [m.id, m]));
  const table = store.tables.find((t) => t.id === tab.tableId)!;
  const area = store.areas.find((a) => a.id === table.areaId)!;
  const all = tabLines(store, tab.id);
  const states = lineStates(all);
  const grouped = new Map<string, BillLine>();

  for (const l of all) {
    if (l.lineType !== 'NORMAL') continue;
    const st = states.get(l.id)!;
    if (st.remainingQty <= 0 && st.netAmount === 0) continue;
    const item = itemsById.get(l.menuItemId);
    const key = `${l.menuItemId}:${l.unitPrice}`;
    const g = grouped.get(key) ?? {
      name: item?.name ?? `Món #${l.menuItemId}`,
      qty: 0,
      unitPrice: l.unitPrice,
      amount: 0,
      discount: 0
    };
    g.qty += st.remainingQty;
    g.amount += st.netAmount;
    g.discount += st.discountAmount;
    grouped.set(key, g);
  }

  const subtotal = all.reduce((sum, l) => sum + l.qty * l.unitPrice, 0);
  return {
    tabId: tab.id,
    billNo: tab.billNo ?? billNoOf(tab),
    tableCode: table.code,
    areaName: area.name,
    guestCount: tab.guestCount,
    openedAt: tab.openedAt,
    lines: [...grouped.values()].filter((g) => g.qty > 0 || g.amount !== 0),
    subtotal,
    discount: tab.billDiscount,
    total: subtotal - tab.billDiscount
  };
}

function presentShift(store: MockStore, shiftId: number): ShiftRecord {
  const s = store.shifts.find((x) => x.id === shiftId)!;
  const staffMap = new Map(store.staff.map((st) => [st.id, st]));
  const opener = staffMap.get(s.staffId);
  const closer = s.closedById ? staffMap.get(s.closedById) : null;

  let cashSales = s.cashSales ?? 0;
  let transferSales = s.transferSales ?? 0;
  if (!s.closedAt || s.cashSales == null || s.transferSales == null) {
    const startMs = new Date(s.openedAt).getTime();
    const endMs = s.closedAt ? new Date(s.closedAt).getTime() : Date.now();
    const inRange = store.payments.filter((p) => {
      const t = new Date(p.createdAt).getTime();
      return t >= startMs && t < endMs;
    });
    cashSales = inRange.filter((p) => p.method === 'CASH').reduce((acc, p) => acc + p.amount, 0);
    transferSales = inRange.filter((p) => p.method === 'TRANSFER').reduce((acc, p) => acc + p.amount, 0);
  }

  const expectedCash = s.openingCash + cashSales;
  return {
    id: s.id,
    staff: { id: s.staffId, fullName: opener?.fullName ?? 'Nhân viên' },
    openedAt: s.openedAt,
    openingCash: s.openingCash,
    closedAt: s.closedAt,
    closedBy: s.closedById ? { id: s.closedById, fullName: closer?.fullName ?? 'Quản lý' } : null,
    countedCash: s.countedCash,
    cashSales,
    transferSales,
    expectedCash,
    difference: s.countedCash != null ? s.countedCash - expectedCash : null,
    status: s.closedAt ? 'CLOSED' : 'OPEN'
  };
}

export const mockTabsHandler = {
  listAreas(includeTables: boolean) {
    const store = getMockStore();
    return store.areas
      .filter((a) => a.active)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
      .map((a) => ({
        id: a.id,
        name: a.name,
        sortOrder: a.sortOrder,
        ...(includeTables
          ? {
              tables: store.tables
                .filter((t) => t.active && t.areaId === a.id)
                .sort((x, y) => x.sortOrder - y.sortOrder || x.code.localeCompare(y.code, 'vi', { numeric: true }))
                .map((t) => ({ id: t.id, code: t.code, sortOrder: t.sortOrder, areaId: t.areaId }))
            }
          : {})
      }));
  },

  getMenu() {
    const store = getMockStore();
    const happy = loadHappyPriceMap(store);
    const stationMap = new Map(store.stations.map((s) => [s.id, s]));
    const groups = [...store.menuGroups].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);

    return groups
      .map((g) => {
        const items = store.menuItems
          .filter((i) => i.active && i.groupId === g.id)
          .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
          .map((i) => {
            const st = stationMap.get(i.stationId)!;
            return {
              id: i.id,
              name: i.name,
              shortcut: i.shortcut,
              unit: i.unit,
              price: happy.get(i.id) ?? i.price,
              regularPrice: i.price,
              isHappyHour: happy.has(i.id),
              available: i.available,
              stationId: st.id,
              stationName: st.name,
              beerVolumeMl: i.beerVolumeMl
            };
          });
        return { id: g.id, name: g.name, items };
      })
      .filter((g) => g.items.length > 0);
  },

  summary() {
    const store = getMockStore();
    const activeAreaIds = new Set(store.areas.filter((a) => a.active).map((a) => a.id));
    const tables = store.tables
      .filter((t) => t.active && activeAreaIds.has(t.areaId))
      .sort((a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code, 'vi', { numeric: true }));

    const openTabs = store.tabs.filter((t) => t.status === 'OPEN');
    const byTable = new Map(openTabs.map((t) => [t.tableId, t]));
    const provCount = new Map<number, number>();
    for (const p of store.prints) {
      if (p.kind === 'PROVISIONAL') provCount.set(p.tabId, (provCount.get(p.tabId) ?? 0) + 1);
    }

    let openAmount = 0;
    const rows = tables.map((t) => {
      const tab = byTable.get(t.id);
      if (!tab) return { tableId: t.id, code: t.code, areaId: t.areaId, status: 'EMPTY' as const };
      const total = tabSubtotal(store, tab.id) - tab.billDiscount;
      openAmount += total;
      return {
        tableId: t.id,
        code: t.code,
        areaId: t.areaId,
        status: (provCount.get(tab.id) ?? 0) > 0 ? ('PROVISIONAL_PRINTED' as const) : ('OCCUPIED' as const),
        tabId: tab.id,
        total,
        guestCount: tab.guestCount,
        openedAt: tab.openedAt
      };
    });

    const openShift = [...store.shifts].reverse().find((s) => s.closedAt === null);
    const opener = openShift ? store.staff.find((s) => s.id === openShift.staffId) : null;

    return {
      occupied: rows.filter((r) => r.status !== 'EMPTY').length,
      totalTables: rows.length,
      openAmount,
      shift: openShift
        ? { id: openShift.id, openedAt: openShift.openedAt, openedBy: { id: openShift.staffId, fullName: opener?.fullName ?? 'Nhân viên' } }
        : null,
      tables: rows
    };
  },

  getTab(tabId: number) {
    const store = getMockStore();
    const tab = store.tabs.find((t) => t.id === tabId);
    if (!tab) throw new ApiError('Không tìm thấy phiên bàn', 404, 'NOT_FOUND');

    const table = store.tables.find((t) => t.id === tab.tableId)!;
    const area = store.areas.find((a) => a.id === table.areaId)!;
    const staffMap = new Map(store.staff.map((s) => [s.id, { id: s.id, fullName: s.fullName }]));
    const itemMap = new Map(store.menuItems.map((m) => [m.id, m]));
    const stationMap = new Map(store.stations.map((s) => [s.id, s]));

    const tabRounds = store.rounds.filter((r) => r.tabId === tab.id).sort((a, b) => a.id - b.id);
    const allLines = tabLines(store, tab.id).sort((a, b) => a.id - b.id);
    const states = lineStates(allLines);
    const subtotal = allLines.reduce((sum, l) => sum + l.qty * l.unitPrice, 0);
    const maxProv = store.prints
      .filter((p) => p.tabId === tab.id && p.kind === 'PROVISIONAL')
      .reduce((max, p) => Math.max(max, p.printNo), 0);

    return {
      id: tab.id,
      billNo: tab.billNo ?? billNoOf(tab),
      status: tab.status,
      table: { id: table.id, code: table.code, areaId: area.id, areaName: area.name },
      guestCount: tab.guestCount,
      openedAt: tab.openedAt,
      openedBy: staffMap.get(tab.openedById) ?? { id: tab.openedById, fullName: 'Nhân viên' },
      closedAt: tab.closedAt,
      mergedIntoId: tab.mergedIntoId,
      provisionalCount: maxProv,
      subtotal,
      billDiscount: tab.billDiscount,
      total: subtotal - tab.billDiscount,
      rounds: tabRounds.map((r) => ({
        id: r.id,
        createdAt: r.createdAt,
        createdBy: staffMap.get(r.createdById) ?? { id: r.createdById, fullName: 'Nhân viên' },
        lines: allLines
          .filter((l) => l.roundId === r.id)
          .map((l) => {
            const item = itemMap.get(l.menuItemId)!;
            const st = stationMap.get(item.stationId)!;
            const state = states.get(l.id);
            return {
              id: l.id,
              menuItemId: l.menuItemId,
              name: item.name,
              unit: item.unit,
              stationId: st.id,
              stationName: st.name,
              qty: l.qty,
              unitPrice: l.unitPrice,
              amount: l.qty * l.unitPrice,
              note: l.note,
              lineType: l.lineType,
              refLineId: l.refLineId,
              reason: l.reason,
              requestedBy: l.requestedById ? staffMap.get(l.requestedById) ?? null : null,
              approvedBy: l.approvedById ? staffMap.get(l.approvedById) ?? null : null,
              createdAt: l.createdAt,
              ...(state ? state : {})
            };
          })
      }))
    };
  },

  openTab(tableId: number, guestCount: number | null) {
    const store = getMockStore();
    const actor = getMockActor(store);
    const table = store.tables.find((t) => t.id === tableId && t.active);
    if (!table) throw new ApiError('Không tìm thấy bàn', 404, 'NOT_FOUND');

    const existing = store.tabs.find((t) => t.tableId === tableId && t.status === 'OPEN');
    if (existing) {
      throw new ApiError('Bàn đã được mở', 409, 'TABLE_ALREADY_OPEN', { tabId: existing.id });
    }

    const tab: MockTab = {
      id: store.nextId++,
      tableId,
      guestCount,
      status: 'OPEN',
      openedAt: new Date().toISOString(),
      openedById: actor.id,
      closedAt: null,
      billNo: null,
      billDiscount: 0,
      mergedIntoId: null,
      billDiscountReason: null,
      billDiscountNote: null,
      billDiscountById: null,
      billDiscountApprovedById: null
    };
    store.tabs.push(tab);
    saveMockStore(store);
    return { id: tab.id, tableId: tab.tableId, guestCount: tab.guestCount, status: tab.status, openedAt: tab.openedAt };
  },

  sendRound(tabId: number, items: Array<{ menuItemId: number; qty: number; note?: string | null }>) {
    const store = getMockStore();
    const actor = getMockActor(store);
    const tab = store.tabs.find((t) => t.id === tabId);
    if (!tab) throw new ApiError('Không tìm thấy phiên bàn', 404, 'NOT_FOUND');
    if (tab.status !== 'OPEN') throw new ApiError('Phiên bàn không còn mở', 409, 'TAB_NOT_OPEN');

    const table = store.tables.find((t) => t.id === tab.tableId)!;
    const itemMap = new Map(store.menuItems.map((m) => [m.id, m]));
    const stationMap = new Map(store.stations.map((s) => [s.id, s]));
    const tapMap = new Map(store.taps.map((t) => [t.id, t]));

    for (const entry of items) {
      const it = itemMap.get(entry.menuItemId);
      if (!it || !it.active) throw new ApiError('Món không tồn tại hoặc đã ngừng bán', 404, 'NOT_FOUND');
      if (!it.available) throw new ApiError(`Món "${it.name}" đã hết`, 409, 'ITEM_UNAVAILABLE', { menuItemId: it.id });
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const happy = loadHappyPriceMap(store, now);
    const roundId = store.nextId++;
    store.rounds.push({ id: roundId, tabId, createdAt: nowIso, createdById: actor.id });

    const ticketsMap = new Map<number, KitchenTicket & { sortOrder: number }>();
    for (const entry of items) {
      const it = itemMap.get(entry.menuItemId)!;
      const st = stationMap.get(it.stationId)!;
      const tap = it.beerVolumeMl && it.defaultTapId ? tapMap.get(it.defaultTapId) : undefined;
      store.lines.push({
        id: store.nextId++,
        roundId,
        menuItemId: it.id,
        qty: entry.qty,
        unitPrice: happy.get(it.id) ?? it.price,
        note: entry.note?.trim() || null,
        lineType: 'NORMAL',
        refLineId: null,
        reason: null,
        requestedById: null,
        approvedById: null,
        tapId: tap ? tap.id : null,
        kegId: tap ? tap.currentKegId : null,
        createdAt: nowIso
      });

      const ticket = ticketsMap.get(st.id) ?? {
        stationId: st.id,
        stationName: st.name,
        sortOrder: st.sortOrder,
        tableCode: table.code,
        lines: []
      };
      ticket.lines.push({ name: it.name, qty: entry.qty, note: entry.note?.trim() || null });
      ticketsMap.set(st.id, ticket);
    }

    saveMockStore(store);
    return {
      round: { id: roundId, tabId, createdAt: nowIso, createdBy: { id: actor.id, fullName: actor.fullName } },
      tickets: [...ticketsMap.values()]
        .sort((a, b) => a.sortOrder - b.sortOrder || a.stationId - b.stationId)
        .map(({ sortOrder: _s, ...t }) => t),
      tabTotal: tabSubtotal(store, tabId) - tab.billDiscount
    };
  },

  moveOrMerge(tabId: number, targetTableId: number, merge: boolean) {
    const store = getMockStore();
    getMockActor(store);
    const src = store.tabs.find((t) => t.id === tabId);
    if (!src) throw new ApiError('Không tìm thấy phiên bàn', 404, 'NOT_FOUND');
    if (src.status !== 'OPEN') throw new ApiError('Phiên bàn không còn mở', 409, 'TAB_NOT_OPEN');
    if (src.tableId === targetTableId) throw new ApiError('Bàn đích trùng bàn hiện tại', 400, 'SAME_TABLE');

    const target = store.tables.find((t) => t.id === targetTableId && t.active);
    if (!target) throw new ApiError('Không tìm thấy bàn đích', 404, 'NOT_FOUND');
    const targetTab = store.tabs.find((t) => t.tableId === targetTableId && t.status === 'OPEN');

    if (!merge) {
      if (targetTab) throw new ApiError('Bàn đích đang có khách, hãy dùng Gộp bàn', 409, 'TABLE_NOT_EMPTY');
      src.tableId = target.id;
      saveMockStore(store);
      return { tabId: src.id, tableId: target.id, tableCode: target.code };
    }

    if (!targetTab) throw new ApiError('Bàn đích đang trống, hãy dùng Chuyển bàn', 409, 'TABLE_EMPTY');
    for (const r of store.rounds) {
      if (r.tabId === src.id) r.tabId = targetTab.id;
    }
    src.status = 'MERGED';
    src.mergedIntoId = targetTab.id;
    src.closedAt = new Date().toISOString();
    if (src.guestCount || targetTab.guestCount) {
      targetTab.guestCount = (src.guestCount ?? 0) + (targetTab.guestCount ?? 0);
    }
    saveMockStore(store);
    return {
      targetTabId: targetTab.id,
      tableId: target.id,
      tableCode: target.code,
      tabTotal: tabSubtotal(store, targetTab.id) - targetTab.billDiscount
    };
  },

  adjustLine(lineId: number, action: 'void' | 'discount', body: Record<string, unknown>) {
    const store = getMockStore();
    const actor = getMockActor(store);
    const orig = store.lines.find((l) => l.id === lineId);
    if (!orig) throw new ApiError('Không tìm thấy món', 404, 'NOT_FOUND');
    if (orig.lineType !== 'NORMAL') throw new ApiError('Chỉ hủy/giảm được dòng món gốc', 400, 'VALIDATION_ERROR');

    const round = store.rounds.find((r) => r.id === orig.roundId)!;
    const tab = store.tabs.find((t) => t.id === round.tabId)!;
    if (tab.status !== 'OPEN') throw new ApiError('Phiên bàn không còn mở', 409, 'TAB_NOT_OPEN');

    const reason = String(body.reason || '');
    const note = body.note ? String(body.note).trim() : null;
    if (reason === 'OTHER' && !note) {
      throw new ApiError('Lý do "Khác" phải có ghi chú', 400, 'VALIDATION_ERROR');
    }

    const related = store.lines.filter((l) => l.id === orig.id || l.refLineId === orig.id);
    const state = lineStates(related).get(orig.id)!;

    if (action === 'void') {
      const qty = Math.round(Number(body.qty || 0));
      if (qty < 1 || qty > state.remainingQty) {
        throw new ApiError(`Không hủy được nhiều hơn số lượng còn lại (${state.remainingQty})`, 400, 'QTY_EXCEEDED', {
          remainingQty: state.remainingQty
        });
      }
      if (state.netAmount - qty * orig.unitPrice < 0) {
        throw new ApiError('Món này đã được giảm giá, hủy số lượng này sẽ làm tiền món bị âm', 400, 'VALIDATION_ERROR');
      }
      const approvedById = resolveMockApprover(store, actor, body.approverPin as string | undefined);
      const created: MockOrderLine = {
        id: store.nextId++,
        roundId: orig.roundId,
        menuItemId: orig.menuItemId,
        qty: -qty,
        unitPrice: orig.unitPrice,
        note,
        lineType: 'VOID',
        refLineId: orig.id,
        reason,
        requestedById: actor.id,
        approvedById,
        tapId: orig.tapId,
        kegId: orig.kegId,
        createdAt: new Date().toISOString()
      };
      store.lines.push(created);
      saveMockStore(store);
      return { ...created, requestedBy: created.requestedById, approvedBy: created.approvedById, tabTotal: tabSubtotal(store, tab.id) - tab.billDiscount };
    }

    const type = body.type as 'PERCENT' | 'AMOUNT';
    const value = Number(body.value || 0);
    const amount = type === 'PERCENT' ? Math.round((state.netAmount * value) / 100) : Math.round(value);
    if (amount <= 0) throw new ApiError('Số tiền giảm phải lớn hơn 0', 400, 'VALIDATION_ERROR');
    if (amount > state.netAmount) {
      throw new ApiError(`Không giảm được nhiều hơn tiền còn lại của món (${state.netAmount})`, 400, 'DISCOUNT_EXCEEDED', {
        netAmount: state.netAmount
      });
    }
    const approvedById = resolveMockApprover(store, actor, body.approverPin as string | undefined);
    const created: MockOrderLine = {
      id: store.nextId++,
      roundId: orig.roundId,
      menuItemId: orig.menuItemId,
      qty: 1,
      unitPrice: -amount,
      note,
      lineType: 'DISCOUNT',
      refLineId: orig.id,
      reason,
      requestedById: actor.id,
      approvedById,
      tapId: null,
      kegId: null,
      createdAt: new Date().toISOString()
    };
    store.lines.push(created);
    saveMockStore(store);
    return { ...created, requestedBy: created.requestedById, approvedBy: created.approvedById, tabTotal: tabSubtotal(store, tab.id) - tab.billDiscount };
  },

  provisional(tabId: number): ProvisionalBill {
    const store = getMockStore();
    const actor = getMockActor(store);
    const tab = store.tabs.find((t) => t.id === tabId);
    if (!tab) throw new ApiError('Không tìm thấy phiên bàn', 404, 'NOT_FOUND');
    if (tab.status !== 'OPEN') throw new ApiError('Phiên bàn không còn mở', 409, 'TAB_NOT_OPEN');

    const prevNo = store.prints
      .filter((p) => p.tabId === tabId && p.kind === 'PROVISIONAL')
      .reduce((m, p) => Math.max(m, p.printNo), 0);
    const printNo = prevNo + 1;
    const printedAt = new Date().toISOString();
    store.prints.push({ id: store.nextId++, tabId, kind: 'PROVISIONAL', printNo, printedAt });
    saveMockStore(store);

    const bill = buildBill(store, tab);
    return { ...bill, kind: 'PROVISIONAL', printNo, printedAt, printedBy: actor.fullName };
  },

  vietqr(tabId: number, amount?: number): VietQrInfo {
    const store = getMockStore();
    getMockActor(store);
    const tab = store.tabs.find((t) => t.id === tabId);
    if (!tab) throw new ApiError('Không tìm thấy phiên bàn', 404, 'NOT_FOUND');
    const val = amount ?? tabSubtotal(store, tabId) - tab.billDiscount;
    if (val <= 0) throw new ApiError('Số tiền chuyển khoản phải lớn hơn 0', 400, 'VALIDATION_ERROR');

    const billNo = tab.billNo ?? billNoOf(tab);
    const addInfo = `BH${billNo.replace(/[^0-9A-Za-z]/g, '').replace(/^HD/, '')}`;
    const url = `https://img.vietqr.io/image/MB-0123456789-compact2.png?amount=${Math.round(val)}&addInfo=${addInfo}&accountName=QUAN%20BIA%20HOI%20DEMO`;
    return { url, amount: val, addInfo, billNo, bank: 'MB', account: '0123456789', accountName: 'QUAN BIA HOI DEMO' };
  },

  pay(tabId: number, body: Record<string, unknown>): CompletedBill {
    const store = getMockStore();
    const actor = getMockActor(store);
    const tab = store.tabs.find((t) => t.id === tabId);
    if (!tab) throw new ApiError('Không tìm thấy phiên bàn', 404, 'NOT_FOUND');
    if (tab.status !== 'OPEN') throw new ApiError('Phiên bàn không còn mở', 409, 'TAB_NOT_OPEN');

    const subtotal = tabSubtotal(store, tabId);
    const bd = body.billDiscount as { type: 'PERCENT' | 'AMOUNT'; value: number; reason?: string; note?: string | null } | undefined;
    const rawDiscount = bd && bd.value > 0
      ? bd.type === 'PERCENT'
        ? Math.round((subtotal * bd.value) / 100)
        : Math.round(bd.value)
      : 0;
    const discount = Math.max(0, Math.min(rawDiscount, subtotal));
    const total = subtotal - discount;
    const approvedById = discount > 0 ? resolveMockApprover(store, actor, body.approverPin as string | undefined) : null;

    const inputPayments = (body.payments as Array<{ method: 'CASH' | 'TRANSFER'; amount: number }>) ?? [];
    const cash = inputPayments.filter((p) => p.method === 'CASH').reduce((s, p) => s + p.amount, 0);
    const transfers = inputPayments.filter((p) => p.method === 'TRANSFER');
    const transfer = transfers.reduce((s, p) => s + p.amount, 0);
    const paid = cash + transfer;
    if (paid < total) {
      throw new ApiError('Số tiền nhận chưa đủ', 400, 'INSUFFICIENT_PAYMENT', { total, paid, missing: total - paid });
    }
    const change = paid - total;
    if (change > cash) {
      throw new ApiError('Số tiền chuyển khoản vượt quá số phải trả', 400, 'OVERPAID_TRANSFER');
    }

    const netCash = cash - change;
    const rows = [
      ...(netCash > 0 ? [{ method: 'CASH' as const, amount: netCash }] : []),
      ...transfers.map((p) => ({ method: 'TRANSFER' as const, amount: p.amount }))
    ];
    const paidAt = new Date().toISOString();
    for (const r of rows) {
      store.payments.push({ id: store.nextId++, tabId, method: r.method, amount: r.amount, receivedById: actor.id, createdAt: paidAt });
    }

    const billNo = billNoOf(tab);
    tab.status = 'PAID';
    tab.closedAt = paidAt;
    tab.billNo = billNo;
    tab.billDiscount = discount;
    if (discount > 0) {
      tab.billDiscountReason = bd?.reason ?? 'OTHER';
      tab.billDiscountNote = bd?.note ?? null;
      tab.billDiscountById = actor.id;
      tab.billDiscountApprovedById = approvedById;
    }
    store.prints.push({ id: store.nextId++, tabId, kind: 'FINAL', printNo: 1, printedAt: paidAt });
    saveMockStore(store);

    const bill = buildBill(store, tab);
    return {
      ...bill,
      kind: 'FINAL',
      paid,
      change,
      payments: rows,
      paidAt,
      cashier: actor.fullName
    };
  },

  currentShift() {
    const store = getMockStore();
    getMockActor(store);
    const open = [...store.shifts].reverse().find((s) => s.closedAt === null);
    return open ? presentShift(store, open.id) : null;
  },

  listShifts() {
    const store = getMockStore();
    const actor = getMockActor(store);
    requireMockRole(actor, ['SHIFT_MANAGER', 'OWNER']);
    return [...store.shifts]
      .sort((a, b) => b.id - a.id)
      .slice(0, 50)
      .map((s) => presentShift(store, s.id));
  },

  openShift(openingCash: number) {
    const store = getMockStore();
    const actor = getMockActor(store);
    const existing = store.shifts.find((s) => s.closedAt === null);
    if (existing) {
      throw new ApiError('Đang có ca chưa đóng, không thể mở ca mới', 409, 'SHIFT_ALREADY_OPEN', { shiftId: existing.id });
    }
    const shiftId = store.nextId++;
    store.shifts.push({
      id: shiftId,
      staffId: actor.id,
      openedAt: new Date().toISOString(),
      openingCash: Math.max(0, Math.round(openingCash)),
      closedAt: null,
      closedById: null,
      countedCash: null,
      cashSales: null,
      transferSales: null
    });
    saveMockStore(store);
    return presentShift(store, shiftId);
  },

  closeShift(shiftId: number, countedCash: number) {
    const store = getMockStore();
    const actor = getMockActor(store);
    requireMockRole(actor, ['SHIFT_MANAGER', 'OWNER']);
    const shift = store.shifts.find((s) => s.id === shiftId);
    if (!shift) throw new ApiError('Không tìm thấy ca', 404, 'NOT_FOUND');
    if (shift.closedAt) throw new ApiError('Ca này đã đóng', 409, 'SHIFT_ALREADY_CLOSED');

    const closedAt = new Date().toISOString();
    const startMs = new Date(shift.openedAt).getTime();
    const endMs = new Date(closedAt).getTime();
    const inRange = store.payments.filter((p) => {
      const t = new Date(p.createdAt).getTime();
      return t >= startMs && t < endMs;
    });
    shift.closedAt = closedAt;
    shift.closedById = actor.id;
    shift.countedCash = Math.max(0, Math.round(countedCash));
    shift.cashSales = inRange.filter((p) => p.method === 'CASH').reduce((acc, p) => acc + p.amount, 0);
    shift.transferSales = inRange.filter((p) => p.method === 'TRANSFER').reduce((acc, p) => acc + p.amount, 0);
    saveMockStore(store);
    return presentShift(store, shift.id);
  },

  listTaps() {
    const store = getMockStore();
    getMockActor(store);
    const kegMap = new Map(store.kegs.map((k) => [k.id, k]));
    const taps = [...store.taps]
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
      .map((t) => {
        const k = t.currentKegId ? kegMap.get(t.currentKegId) : undefined;
        const soldMl = k ? soldMlForKeg(store, k.id) : 0;
        return {
          id: t.id,
          name: t.name,
          currentKeg: k
            ? {
                id: k.id,
                code: k.code,
                beerName: k.beerName,
                capacityMl: k.capacityMl,
                tappedAt: k.tappedAt,
                soldMl,
                percent: Math.round((soldMl / k.capacityMl) * 1000) / 10
              }
            : null
        };
      });

    const inStockKegs = store.kegs
      .filter((k) => k.status === 'IN_STOCK')
      .sort((a, b) => a.receivedAt.localeCompare(b.receivedAt) || a.id - b.id)
      .map((k) => ({ id: k.id, code: k.code, beerName: k.beerName, capacityMl: k.capacityMl, receivedAt: k.receivedAt }));

    return { taps, inStockKegs };
  },

  changeKeg(tapId: number, kegId: number, confirm = false) {
    const store = getMockStore();
    getMockActor(store);
    const tap = store.taps.find((t) => t.id === tapId);
    if (!tap) throw new ApiError('Không tìm thấy vòi', 404, 'NOT_FOUND');
    const next = store.kegs.find((k) => k.id === kegId);
    if (!next) throw new ApiError('Không tìm thấy keg', 404, 'NOT_FOUND');
    if (next.status !== 'IN_STOCK') throw new ApiError('Chỉ chọn được keg đang "Trong kho"', 409, 'KEG_NOT_IN_STOCK');

    const nowIso = new Date().toISOString();
    let old: { id: number; code: string; soldMl: number } | null = null;
    if (tap.currentKegId) {
      const current = store.kegs.find((k) => k.id === tap.currentKegId);
      if (current) {
        const soldMl = soldMlForKeg(store, current.id);
        const percent = Math.round((soldMl / current.capacityMl) * 1000) / 10;
        if (percent < 90 && !confirm) {
          throw new ApiError(`Keg mới bán ${percent}%, chắc chắn thay?`, 409, 'KEG_NOT_FINISHED', {
            kegId: current.id,
            soldMl,
            capacityMl: current.capacityMl,
            percent
          });
        }
        current.status = 'EMPTY';
        current.emptiedAt = nowIso;
        current.soldMl = soldMl;
        old = { id: current.id, code: current.code, soldMl };
      }
    }

    next.status = 'TAPPED';
    next.tapId = tap.id;
    next.tappedAt = nowIso;
    tap.currentKegId = next.id;
    saveMockStore(store);

    return { tapId: tap.id, emptiedKeg: old, tappedKeg: { id: next.id, code: next.code, tappedAt: nowIso } };
  }
};
