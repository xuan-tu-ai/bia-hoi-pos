import { cacheService } from '../lib/storage.ts';
import { ApiError } from '../services/client.ts';
import type {
  Area,
  BillLine,
  CompletedBill,
  KitchenTicket,
  LineType,
  ProvisionalBill,
  ShiftRecord,
  VietQrInfo
} from '../types/index.ts';

const STORAGE_KEY = 'pos-backend-mock-v2';

interface MockMenuItem {
  id: number;
  name: string;
  shortcut: string;
  unit: string;
  groupId: number;
  groupName: string;
  price: number;
  regularPrice: number;
  isHappyHour: boolean;
  available: boolean;
  stationId: number;
  stationName: string;
  beerVolumeMl: number | null;
}

interface MockLine {
  id: number;
  menuItemId: number;
  name: string;
  unit: string;
  stationId: number;
  stationName: string;
  qty: number;
  unitPrice: number;
  note: string | null;
  lineType: LineType;
  refLineId: number | null;
  reason: string | null;
  requestedBy: { id: number; fullName: string } | null;
  approvedBy: { id: number; fullName: string } | null;
  createdAt: string;
}

interface MockRound {
  id: number;
  createdAt: string;
  createdBy: { id: number; fullName: string };
  lines: MockLine[];
}

interface MockTab {
  id: number;
  tableId: number;
  guestCount: number | null;
  status: 'OPEN' | 'PAID' | 'MERGED';
  openedAt: string;
  openedBy: { id: number; fullName: string };
  closedAt: string | null;
  billNo: string;
  billDiscount: number;
  mergedIntoId: number | null;
  provisionalCount: number;
  rounds: MockRound[];
}

interface MockStore {
  nextId: number;
  areas: Area[];
  menu: MockMenuItem[];
  tabs: MockTab[];
  shift: ShiftRecord | null;
}

const DEFAULT_AREAS: Area[] = [
  {
    id: 1,
    name: 'Trong nhà',
    sortOrder: 1,
    tables: Array.from({ length: 30 }, (_, i) => ({
      id: i + 1,
      code: String(i + 1),
      sortOrder: i + 1,
      areaId: 1
    }))
  },
  {
    id: 2,
    name: 'Sân',
    sortOrder: 2,
    tables: Array.from({ length: 30 }, (_, i) => ({
      id: 31 + i,
      code: String(31 + i),
      sortOrder: 31 + i,
      areaId: 2
    }))
  },
  {
    id: 3,
    name: 'Tầng 2',
    sortOrder: 3,
    tables: Array.from({ length: 20 }, (_, i) => ({
      id: 61 + i,
      code: String(61 + i),
      sortOrder: 61 + i,
      areaId: 3
    }))
  }
];

const DEFAULT_MENU: MockMenuItem[] = [
  {
    id: 1,
    name: 'Bia hơi cốc 0,5L',
    shortcut: 'b',
    unit: 'cốc',
    groupId: 1,
    groupName: 'Bia',
    price: 15000,
    regularPrice: 15000,
    isHappyHour: false,
    available: true,
    stationId: 1,
    stationName: 'Quầy rót bia',
    beerVolumeMl: 500
  },
  {
    id: 2,
    name: 'Ca bia 1,5L',
    shortcut: 'ca',
    unit: 'ca',
    groupId: 1,
    groupName: 'Bia',
    price: 42000,
    regularPrice: 42000,
    isHappyHour: false,
    available: true,
    stationId: 1,
    stationName: 'Quầy rót bia',
    beerVolumeMl: 1500
  },
  {
    id: 3,
    name: 'Tháp bia 3L',
    shortcut: 'thap',
    unit: 'tháp',
    groupId: 1,
    groupName: 'Bia',
    price: 80000,
    regularPrice: 80000,
    isHappyHour: false,
    available: true,
    stationId: 1,
    stationName: 'Quầy rót bia',
    beerVolumeMl: 3000
  },
  {
    id: 4,
    name: 'Ngô nướng',
    shortcut: 'ngo',
    unit: 'bắp',
    groupId: 2,
    groupName: 'Đồ nướng',
    price: 25000,
    regularPrice: 25000,
    isHappyHour: false,
    available: true,
    stationId: 2,
    stationName: 'Bếp nướng',
    beerVolumeMl: null
  },
  {
    id: 5,
    name: 'Chân gà nướng',
    shortcut: 'cg',
    unit: 'đĩa',
    groupId: 2,
    groupName: 'Đồ nướng',
    price: 69000,
    regularPrice: 69000,
    isHappyHour: false,
    available: true,
    stationId: 2,
    stationName: 'Bếp nướng',
    beerVolumeMl: null
  },
  {
    id: 6,
    name: 'Đậu bắp nướng',
    shortcut: 'daubap',
    unit: 'đĩa',
    groupId: 2,
    groupName: 'Đồ nướng',
    price: 35000,
    regularPrice: 35000,
    isHappyHour: false,
    available: false,
    stationId: 2,
    stationName: 'Bếp nướng',
    beerVolumeMl: null
  },
  {
    id: 7,
    name: 'Khoai tây chiên',
    shortcut: 'khoai',
    unit: 'đĩa',
    groupId: 3,
    groupName: 'Đồ chiên',
    price: 39000,
    regularPrice: 39000,
    isHappyHour: false,
    available: true,
    stationId: 3,
    stationName: 'Bếp chiên',
    beerVolumeMl: null
  },
  {
    id: 8,
    name: 'Lạc rang',
    shortcut: 'lac',
    unit: 'đĩa',
    groupId: 4,
    groupName: 'Đồ nhắm',
    price: 15000,
    regularPrice: 15000,
    isHappyHour: false,
    available: true,
    stationId: 1,
    stationName: 'Quầy rót bia',
    beerVolumeMl: null
  }
];

function createInitialStore(): MockStore {
  const now = Date.now();
  const ymd = new Date(now).toISOString().slice(0, 10).replace(/-/g, '');
  let idSeq = 1000;
  const tabs: MockTab[] = Array.from({ length: 20 }, (_, idx) => {
    const tableId = idx + 1;
    const tabId = 301 + idx;
    const openedAt = new Date(now - (idx * 7 + 15) * 60_000).toISOString();
    const item = DEFAULT_MENU[idx % 4];
    const food = DEFAULT_MENU[4];
    return {
      id: tabId,
      tableId,
      guestCount: 2 + (idx % 5),
      status: 'OPEN',
      openedAt,
      openedBy: { id: 2, fullName: 'Nguyễn Thị Lan' },
      closedAt: null,
      billNo: `HD-${ymd}-${String(tabId).padStart(4, '0')}`,
      billDiscount: 0,
      mergedIntoId: null,
      provisionalCount: idx < 3 ? 1 : 0,
      rounds: [
        {
          id: idSeq++,
          createdAt: openedAt,
          createdBy: { id: 2, fullName: 'Nguyễn Thị Lan' },
          lines: [
            {
              id: idSeq++,
              menuItemId: item.id,
              name: item.name,
              unit: item.unit,
              stationId: item.stationId,
              stationName: item.stationName,
              qty: 2 + (idx % 3),
              unitPrice: item.price,
              note: null,
              lineType: 'NORMAL',
              refLineId: null,
              reason: null,
              requestedBy: null,
              approvedBy: null,
              createdAt: openedAt
            },
            {
              id: idSeq++,
              menuItemId: food.id,
              name: food.name,
              unit: food.unit,
              stationId: food.stationId,
              stationName: food.stationName,
              qty: 1,
              unitPrice: food.price,
              note: null,
              lineType: 'NORMAL',
              refLineId: null,
              reason: null,
              requestedBy: null,
              approvedBy: null,
              createdAt: openedAt
            }
          ]
        }
      ]
    };
  });
  return {
    nextId: idSeq + 1,
    areas: DEFAULT_AREAS,
    menu: DEFAULT_MENU,
    tabs,
    shift: null
  };
}

function getStore(): MockStore {
  const existing = cacheService.get<MockStore>(STORAGE_KEY);
  if (existing) return existing;
  const created = createInitialStore();
  cacheService.set(STORAGE_KEY, created);
  return created;
}

function saveStore(store: MockStore) {
  cacheService.set(STORAGE_KEY, store);
}

function tabSubtotal(tab: MockTab): number {
  return tab.rounds
    .flatMap((r) => r.lines)
    .reduce((sum, l) => sum + l.qty * l.unitPrice, 0);
}

function computeLineStates(lines: MockLine[]) {
  const map = new Map<number, { remainingQty: number; discountAmount: number; netAmount: number }>();
  for (const l of lines) {
    if (l.lineType === 'NORMAL') {
      map.set(l.id, { remainingQty: l.qty, discountAmount: 0, netAmount: l.qty * l.unitPrice });
    }
  }
  for (const l of lines) {
    if (l.lineType === 'NORMAL' || l.refLineId == null) continue;
    const st = map.get(l.refLineId);
    if (!st) continue;
    if (l.lineType === 'VOID') st.remainingQty += l.qty;
    else st.discountAmount += -(l.qty * l.unitPrice);
    st.netAmount += l.qty * l.unitPrice;
  }
  return map;
}

function buildMockBillLines(tab: MockTab): BillLine[] {
  const all = tab.rounds.flatMap((r) => r.lines);
  const states = computeLineStates(all);
  const grouped = new Map<string, BillLine>();
  for (const l of all) {
    if (l.lineType !== 'NORMAL') continue;
    const s = states.get(l.id)!;
    if (s.remainingQty <= 0 && s.netAmount === 0) continue;
    const key = `${l.menuItemId}:${l.unitPrice}`;
    const g = grouped.get(key) ?? {
      name: l.name,
      qty: 0,
      unitPrice: l.unitPrice,
      amount: 0,
      discount: 0
    };
    g.qty += s.remainingQty;
    g.amount += s.netAmount;
    g.discount += s.discountAmount;
    grouped.set(key, g);
  }
  return [...grouped.values()];
}

export const mockPosBackend = {
  areasWithTables() {
    return getStore().areas;
  },
  groupedMenu() {
    const store = getStore();
    const groups = new Map<number, { id: number; name: string; items: unknown[] }>();
    for (const item of store.menu) {
      const g = groups.get(item.groupId) ?? { id: item.groupId, name: item.groupName, items: [] };
      g.items.push({
        id: item.id,
        name: item.name,
        shortcut: item.shortcut,
        unit: item.unit,
        price: item.price,
        regularPrice: item.regularPrice,
        isHappyHour: item.isHappyHour,
        available: item.available,
        stationId: item.stationId,
        stationName: item.stationName,
        beerVolumeMl: item.beerVolumeMl
      });
      groups.set(item.groupId, g);
    }
    return [...groups.values()];
  },
  summary() {
    const store = getStore();
    const allTables = store.areas.flatMap((a) => a.tables ?? []);
    const openByTable = new Map(
      store.tabs.filter((t) => t.status === 'OPEN').map((t) => [t.tableId, t])
    );
    let openAmount = 0;
    const tables = allTables.map((table) => {
      const tab = openByTable.get(table.id);
      if (!tab) {
        return { tableId: table.id, code: table.code, areaId: table.areaId, status: 'EMPTY' };
      }
      const total = tabSubtotal(tab) - tab.billDiscount;
      openAmount += total;
      return {
        tableId: table.id,
        code: table.code,
        areaId: table.areaId,
        status: tab.provisionalCount > 0 ? 'PROVISIONAL_PRINTED' : 'OCCUPIED',
        tabId: tab.id,
        total,
        guestCount: tab.guestCount,
        openedAt: tab.openedAt
      };
    });
    return {
      occupied: tables.filter((t) => t.status !== 'EMPTY').length,
      totalTables: allTables.length,
      openAmount,
      shift: store.shift
        ? { id: store.shift.id, openedAt: store.shift.openedAt, openedBy: store.shift.staff }
        : null,
      tables
    };
  },
  getTab(tabId: number) {
    const store = getStore();
    const tab = store.tabs.find((t) => t.id === tabId);
    if (!tab) throw new ApiError('Không tìm thấy phiên bàn', 404, 'NOT_FOUND');
    const tableRef = store.areas.flatMap((a) => a.tables ?? []).find((tb) => tb.id === tab.tableId);
    const areaRef = store.areas.find((a) => a.id === tableRef?.areaId);
    const all = tab.rounds.flatMap((r) => r.lines);
    const states = computeLineStates(all);
    const subtotal = tabSubtotal(tab);
    return {
      id: tab.id,
      billNo: tab.billNo,
      status: tab.status,
      table: {
        id: tab.tableId,
        code: tableRef?.code ?? String(tab.tableId),
        areaId: areaRef?.id ?? 1,
        areaName: areaRef?.name ?? 'Trong nhà'
      },
      guestCount: tab.guestCount,
      openedAt: tab.openedAt,
      openedBy: tab.openedBy,
      closedAt: tab.closedAt,
      mergedIntoId: tab.mergedIntoId,
      provisionalCount: tab.provisionalCount,
      subtotal,
      billDiscount: tab.billDiscount,
      total: subtotal - tab.billDiscount,
      rounds: tab.rounds.map((r) => ({
        ...r,
        lines: r.lines.map((l) => {
          const st = states.get(l.id);
          return {
            ...l,
            amount: l.qty * l.unitPrice,
            ...(st ?? {})
          };
        })
      }))
    };
  },
  openTab(tableId: number, guestCount: number | null, staffName: string) {
    const store = getStore();
    const existing = store.tabs.find((t) => t.tableId === tableId && t.status === 'OPEN');
    if (existing) {
      throw new ApiError('Bàn đã được mở', 409, 'TABLE_ALREADY_OPEN', { tabId: existing.id });
    }
    const id = store.nextId++;
    const now = new Date().toISOString();
    const ymd = now.slice(0, 10).replace(/-/g, '');
    const tab: MockTab = {
      id,
      tableId,
      guestCount,
      status: 'OPEN',
      openedAt: now,
      openedBy: { id: 2, fullName: staffName },
      closedAt: null,
      billNo: `HD-${ymd}-${String(id).padStart(4, '0')}`,
      billDiscount: 0,
      mergedIntoId: null,
      provisionalCount: 0,
      rounds: []
    };
    store.tabs.push(tab);
    saveStore(store);
    return { id: tab.id, tableId: tab.tableId, guestCount: tab.guestCount, status: tab.status, openedAt: tab.openedAt };
  },
  sendRound(tabId: number, items: Array<{ menuItemId: number; qty: number; note?: string | null }>, staffName: string) {
    const store = getStore();
    const tab = store.tabs.find((t) => t.id === tabId && t.status === 'OPEN');
    if (!tab) throw new ApiError('Phiên bàn không còn mở', 409, 'TAB_NOT_OPEN');
    const now = new Date().toISOString();
    const tableRef = store.areas.flatMap((a) => a.tables ?? []).find((tb) => tb.id === tab.tableId);
    const roundId = store.nextId++;
    const ticketsMap = new Map<number, KitchenTicket>();
    const lines: MockLine[] = items.map((entry) => {
      const m = store.menu.find((x) => x.id === entry.menuItemId);
      if (!m) throw new ApiError('Không tìm thấy món', 404, 'NOT_FOUND');
      const ticket = ticketsMap.get(m.stationId) ?? {
        stationId: m.stationId,
        stationName: m.stationName,
        tableCode: tableRef?.code ?? String(tab.tableId),
        lines: []
      };
      ticket.lines.push({ name: m.name, qty: entry.qty, note: entry.note ?? null });
      ticketsMap.set(m.stationId, ticket);
      return {
        id: store.nextId++,
        menuItemId: m.id,
        name: m.name,
        unit: m.unit,
        stationId: m.stationId,
        stationName: m.stationName,
        qty: entry.qty,
        unitPrice: m.price,
        note: entry.note ?? null,
        lineType: 'NORMAL',
        refLineId: null,
        reason: null,
        requestedBy: null,
        approvedBy: null,
        createdAt: now
      };
    });
    const round: MockRound = {
      id: roundId,
      createdAt: now,
      createdBy: { id: 2, fullName: staffName },
      lines
    };
    tab.rounds.push(round);
    saveStore(store);
    return {
      round: { id: round.id, tabId, createdAt: round.createdAt, createdBy: round.createdBy },
      tickets: [...ticketsMap.values()],
      tabTotal: tabSubtotal(tab) - tab.billDiscount
    };
  },
  provisional(tabId: number, staffName: string): ProvisionalBill {
    const store = getStore();
    const tab = store.tabs.find((t) => t.id === tabId && t.status === 'OPEN');
    if (!tab) throw new ApiError('Phiên bàn không còn mở', 409, 'TAB_NOT_OPEN');
    tab.provisionalCount += 1;
    saveStore(store);
    const detail = this.getTab(tabId);
    return {
      tabId: tab.id,
      billNo: tab.billNo,
      tableCode: detail.table.code,
      areaName: detail.table.areaName,
      guestCount: tab.guestCount,
      openedAt: tab.openedAt,
      lines: buildMockBillLines(tab),
      subtotal: detail.subtotal,
      discount: detail.billDiscount,
      total: detail.total,
      kind: 'PROVISIONAL',
      printNo: tab.provisionalCount,
      printedAt: new Date().toISOString(),
      printedBy: staffName
    };
  },
  vietqr(tabId: number, amount?: number): VietQrInfo {
    const store = getStore();
    const tab = store.tabs.find((t) => t.id === tabId);
    if (!tab) throw new ApiError('Không tìm thấy phiên bàn', 404, 'NOT_FOUND');
    const val = amount ?? tabSubtotal(tab) - tab.billDiscount;
    const addInfo = `BH${tab.billNo.replace(/\D/g, '')}`;
    return {
      url: `https://img.vietqr.io/image/MB-0123456789-compact2.png?amount=${val}&addInfo=${addInfo}&accountName=QUAN%20BIA%20HOI%20DEMO`,
      amount: val,
      addInfo,
      billNo: tab.billNo,
      bank: 'MB',
      account: '0123456789',
      accountName: 'QUAN BIA HOI DEMO'
    };
  },
  pay(tabId: number, body: Record<string, unknown>, staffName: string): CompletedBill {
    const store = getStore();
    const tab = store.tabs.find((t) => t.id === tabId && t.status === 'OPEN');
    if (!tab) throw new ApiError('Phiên bàn không còn mở', 409, 'TAB_NOT_OPEN');
    const detail = this.getTab(tabId);
    const bd = body.billDiscount as { type: 'PERCENT' | 'AMOUNT'; value: number } | undefined;
    const discount = bd
      ? bd.type === 'PERCENT'
        ? Math.round((detail.subtotal * bd.value) / 100)
        : Math.min(detail.subtotal, bd.value)
      : 0;
    const total = Math.max(0, detail.subtotal - discount);
    const payments = (body.payments as Array<{ method: 'CASH' | 'TRANSFER'; amount: number }>) ?? [];
    const paid = payments.reduce((s, p) => s + p.amount, 0);
    if (paid < total) throw new ApiError('Số tiền nhận chưa đủ', 400, 'INSUFFICIENT_PAYMENT');
    tab.status = 'PAID';
    tab.closedAt = new Date().toISOString();
    tab.billDiscount = discount;
    saveStore(store);
    return {
      tabId: tab.id,
      billNo: tab.billNo,
      tableCode: detail.table.code,
      areaName: detail.table.areaName,
      guestCount: tab.guestCount,
      openedAt: tab.openedAt,
      lines: buildMockBillLines(tab),
      subtotal: detail.subtotal,
      discount,
      total,
      paid,
      change: paid - total,
      payments,
      paidAt: tab.closedAt,
      cashier: staffName,
      kind: 'FINAL'
    };
  },
  moveOrMerge(tabId: number, targetTableId: number, merge: boolean) {
    const store = getStore();
    const tab = store.tabs.find((t) => t.id === tabId && t.status === 'OPEN');
    if (!tab) throw new ApiError('Phiên bàn không còn mở', 409, 'TAB_NOT_OPEN');
    const targetTab = store.tabs.find((t) => t.tableId === targetTableId && t.status === 'OPEN');
    if (!merge) {
      if (targetTab) throw new ApiError('Bàn đích đang có khách', 409, 'TABLE_NOT_EMPTY');
      tab.tableId = targetTableId;
      saveStore(store);
      return { tabId: tab.id, tableId: targetTableId, tableCode: String(targetTableId) };
    }
    if (!targetTab) throw new ApiError('Bàn đích đang trống', 409, 'TABLE_EMPTY');
    targetTab.rounds.push(...tab.rounds);
    tab.status = 'MERGED';
    tab.mergedIntoId = targetTab.id;
    tab.closedAt = new Date().toISOString();
    saveStore(store);
    return {
      targetTabId: targetTab.id,
      tableId: targetTableId,
      tableCode: String(targetTableId),
      tabTotal: tabSubtotal(targetTab) - targetTab.billDiscount
    };
  },
  adjustLine(lineId: number, action: 'void' | 'discount', body: Record<string, unknown>, staffName: string) {
    const store = getStore();
    for (const tab of store.tabs) {
      if (tab.status !== 'OPEN') continue;
      for (const round of tab.rounds) {
        const line = round.lines.find((l) => l.id === lineId && l.lineType === 'NORMAL');
        if (!line) continue;
        const now = new Date().toISOString();
        if (action === 'void') {
          const qty = Number(body.qty || 1);
          round.lines.push({
            id: store.nextId++,
            menuItemId: line.menuItemId,
            name: line.name,
            unit: line.unit,
            stationId: line.stationId,
            stationName: line.stationName,
            qty: -qty,
            unitPrice: line.unitPrice,
            note: (body.note as string | null) ?? null,
            lineType: 'VOID',
            refLineId: line.id,
            reason: String(body.reason || 'OTHER'),
            requestedBy: { id: 2, fullName: staffName },
            approvedBy: { id: 4, fullName: 'Lê Văn Hùng' },
            createdAt: now
          });
        } else {
          const type = body.type as 'PERCENT' | 'AMOUNT';
          const value = Number(body.value || 0);
          const amount =
            type === 'PERCENT' ? Math.round((line.qty * line.unitPrice * value) / 100) : value;
          round.lines.push({
            id: store.nextId++,
            menuItemId: line.menuItemId,
            name: line.name,
            unit: line.unit,
            stationId: line.stationId,
            stationName: line.stationName,
            qty: 1,
            unitPrice: -amount,
            note: (body.note as string | null) ?? null,
            lineType: 'DISCOUNT',
            refLineId: line.id,
            reason: String(body.reason || 'OTHER'),
            requestedBy: { id: 2, fullName: staffName },
            approvedBy: { id: 4, fullName: 'Lê Văn Hùng' },
            createdAt: now
          });
        }
        saveStore(store);
        return { ok: true };
      }
    }
    throw new ApiError('Không tìm thấy món', 404, 'NOT_FOUND');
  }
};
