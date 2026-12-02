import { ApiError } from '../services/client.ts';
import { getMockActor, requireMockRole } from './auth.ts';
import {
  addDays,
  daysInclusive,
  getMockStore,
  startOfVnDay,
  vnDayRange,
  vnHour,
  vnYmd,
  type MockStore
} from './store.ts';
import { mockTabsHandler } from './tabs.ts';

function resolveRange(queryString: string, defaultDays: number, maxDays?: number) {
  const params = new URLSearchParams(queryString);
  const toStr = params.get('to') || vnYmd(new Date());
  const fromStr = params.get('from') || vnYmd(addDays(vnDayRange(toStr).start, -(defaultDays - 1)));
  if (fromStr > toStr) {
    throw new ApiError('Ngày bắt đầu phải trước ngày kết thúc', 400, 'VALIDATION_ERROR');
  }
  if (maxDays && daysInclusive(fromStr, toStr) > maxDays) {
    throw new ApiError(`Chỉ chọn được tối đa ${maxDays} ngày`, 400, 'RANGE_TOO_LARGE');
  }
  return {
    params,
    from: fromStr,
    to: toStr,
    startMs: vnDayRange(fromStr).start.getTime(),
    endMs: vnDayRange(toStr).end.getTime()
  };
}

const pctChange = (cur: number, prev: number) =>
  prev === 0 ? null : Math.round(((cur - prev) / prev) * 1000) / 10;

function revenueBetween(store: MockStore, startMs: number, endMs: number) {
  let cash = 0;
  let transfer = 0;
  for (const p of store.payments) {
    const t = new Date(p.createdAt).getTime();
    if (t >= startMs && t < endMs) {
      if (p.method === 'CASH') cash += p.amount;
      else transfer += p.amount;
    }
  }
  const bills = store.tabs.filter((t) => {
    if (t.status !== 'PAID' || !t.closedAt) return false;
    const ms = new Date(t.closedAt).getTime();
    return ms >= startMs && ms < endMs;
  }).length;
  return { revenue: cash + transfer, cash, transfer, bills };
}

function openStateAt(store: MockStore, atMs: number) {
  const openTabIds = new Set(
    store.tabs
      .filter((t) => {
        const openedMs = new Date(t.openedAt).getTime();
        const closedMs = t.closedAt ? new Date(t.closedAt).getTime() : null;
        return openedMs <= atMs && (closedMs === null || closedMs > atMs);
      })
      .map((t) => t.id)
  );
  const roundToTab = new Map(store.rounds.map((r) => [r.id, r.tabId]));
  let openAmount = 0;
  for (const l of store.lines) {
    const tabId = roundToTab.get(l.roundId);
    if (tabId && openTabIds.has(tabId) && new Date(l.createdAt).getTime() <= atMs) {
      openAmount += l.qty * l.unitPrice;
    }
  }
  return { occupied: openTabIds.size, openAmount };
}

function hourlyBuckets(store: MockStore, startMs: number, endMs: number): number[] {
  const buckets = Array.from({ length: 24 }, () => 0);
  for (const p of store.payments) {
    const d = new Date(p.createdAt);
    const ms = d.getTime();
    if (ms >= startMs && ms < endMs) buckets[vnHour(d)] += p.amount;
  }
  return buckets;
}

export const mockReportsHandler = {
  today() {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['SHIFT_MANAGER', 'OWNER']);

    const now = new Date();
    const todayStart = startOfVnDay(now);
    const yStart = addDays(todayStart, -1);
    const ySameTime = addDays(now, -1);

    const cur = revenueBetween(store, todayStart.getTime(), now.getTime());
    const prev = revenueBetween(store, yStart.getTime(), ySameTime.getTime());
    const tables = mockTabsHandler.summary();
    const prevOpen = openStateAt(store, ySameTime.getTime());
    const hToday = hourlyBuckets(store, todayStart.getTime(), addDays(todayStart, 1).getTime());
    const hYest = hourlyBuckets(store, yStart.getTime(), todayStart.getTime());

    return {
      generatedAt: now.toISOString(),
      revenue: { value: cur.revenue, yesterday: prev.revenue, changePercent: pctChange(cur.revenue, prev.revenue) },
      openAmount: {
        value: tables.openAmount,
        yesterday: prevOpen.openAmount,
        changePercent: pctChange(tables.openAmount, prevOpen.openAmount)
      },
      occupiedTables: {
        value: tables.occupied,
        total: tables.totalTables,
        yesterday: prevOpen.occupied,
        changePercent: pctChange(tables.occupied, prevOpen.occupied)
      },
      bills: { value: cur.bills, yesterday: prev.bills, changePercent: pctChange(cur.bills, prev.bills) },
      hourly: hToday.map((todayVal, hour) => ({ hour, today: todayVal, yesterday: hYest[hour] })),
      paymentSplit: { cash: cur.cash, transfer: cur.transfer }
    };
  },

  kegLoss(queryString: string) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    const r = resolveRange(queryString, 30);
    const threshold = Number(r.params.get('threshold') ?? 5);
    const tapMap = new Map(store.taps.map((t) => [t.id, t.name]));

    const kegs = store.kegs
      .filter((k) => {
        if (k.status !== 'EMPTY' || !k.emptiedAt) return false;
        const ms = new Date(k.emptiedAt).getTime();
        return ms >= r.startMs && ms < r.endMs;
      })
      .sort((a, b) => new Date(b.emptiedAt!).getTime() - new Date(a.emptiedAt!).getTime());

    let totalLossMl = 0;
    let totalLossAmount = 0;
    const rows = kegs.map((k) => {
      const soldMl = k.soldMl ?? 0;
      const lossMl = k.capacityMl - soldMl;
      const lossPercent = Math.round((lossMl / k.capacityMl) * 1000) / 10;
      const lossAmount = Math.round((lossMl * k.cost) / k.capacityMl);
      totalLossMl += lossMl;
      totalLossAmount += lossAmount;
      return {
        kegId: k.id,
        code: k.code,
        beerName: k.beerName,
        tapName: k.tapId ? tapMap.get(k.tapId) ?? null : null,
        capacityMl: k.capacityMl,
        soldMl,
        lossMl,
        lossPercent,
        lossAmount,
        tappedAt: k.tappedAt,
        emptiedAt: k.emptiedAt,
        durationMinutes:
          k.tappedAt && k.emptiedAt
            ? Math.round((new Date(k.emptiedAt).getTime() - new Date(k.tappedAt).getTime()) / 60_000)
            : null,
        overThreshold: lossPercent > threshold
      };
    });

    return {
      from: r.from,
      to: r.to,
      threshold,
      totalLossLiters: Math.round(totalLossMl / 100) / 10,
      totalLossAmount,
      kegs: rows
    };
  },

  voids(queryString: string) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['SHIFT_MANAGER', 'OWNER']);
    const r = resolveRange(queryString, 7);
    const staffId = r.params.get('staffId') ? Number(r.params.get('staffId')) : undefined;
    const approverId = r.params.get('approverId') ? Number(r.params.get('approverId')) : undefined;
    const reason = r.params.get('reason') || undefined;
    const type = r.params.get('type') as 'VOID' | 'DISCOUNT' | 'BILL_DISCOUNT' | null;

    const staffMap = new Map(store.staff.map((s) => [s.id, { id: s.id, fullName: s.fullName }]));
    const roundMap = new Map(store.rounds.map((rd) => [rd.id, rd]));
    const tabMap = new Map(store.tabs.map((t) => [t.id, t]));
    const tableMap = new Map(store.tables.map((t) => [t.id, t]));
    const itemMap = new Map(store.menuItems.map((m) => [m.id, m]));

    const items: Array<{
      id: string;
      type: 'VOID' | 'DISCOUNT' | 'BILL_DISCOUNT';
      createdAt: string;
      tabId: number;
      tableCode: string;
      itemName: string;
      qty: number | null;
      amount: number;
      reason: string | null;
      note: string | null;
      requestedBy: { id: number; fullName: string } | null;
      approvedBy: { id: number; fullName: string } | null;
    }> = [];

    if (type !== 'BILL_DISCOUNT') {
      for (const l of store.lines) {
        if (l.lineType !== 'VOID' && l.lineType !== 'DISCOUNT') continue;
        if (type && l.lineType !== type) continue;
        const ms = new Date(l.createdAt).getTime();
        if (ms < r.startMs || ms >= r.endMs) continue;
        if (staffId && l.requestedById !== staffId) continue;
        if (approverId && l.approvedById !== approverId) continue;
        if (reason && l.reason !== reason) continue;

        const rd = roundMap.get(l.roundId)!;
        const tab = tabMap.get(rd.tabId)!;
        const tb = tableMap.get(tab.tableId)!;
        const it = itemMap.get(l.menuItemId)!;
        items.push({
          id: `L${l.id}`,
          type: l.lineType,
          createdAt: l.createdAt,
          tabId: tab.id,
          tableCode: tb.code,
          itemName: it.name,
          qty: l.lineType === 'VOID' ? -l.qty : null,
          amount: -(l.qty * l.unitPrice),
          reason: l.reason,
          note: l.note,
          requestedBy: l.requestedById ? staffMap.get(l.requestedById) ?? null : null,
          approvedBy: l.approvedById ? staffMap.get(l.approvedById) ?? null : null
        });
      }
    }

    if (!type || type === 'BILL_DISCOUNT') {
      for (const t of store.tabs) {
        if (t.status !== 'PAID' || t.billDiscount <= 0 || !t.closedAt) continue;
        const ms = new Date(t.closedAt).getTime();
        if (ms < r.startMs || ms >= r.endMs) continue;
        if (staffId && t.billDiscountById !== staffId) continue;
        if (approverId && t.billDiscountApprovedById !== approverId) continue;
        if (reason && t.billDiscountReason !== reason) continue;

        const tb = tableMap.get(t.tableId)!;
        items.push({
          id: `B${t.id}`,
          type: 'BILL_DISCOUNT',
          createdAt: t.closedAt,
          tabId: t.id,
          tableCode: tb.code,
          itemName: `Giảm giá hóa đơn ${t.billNo ?? ''}`.trim(),
          qty: null,
          amount: t.billDiscount,
          reason: t.billDiscountReason,
          note: t.billDiscountNote,
          requestedBy: t.billDiscountById ? staffMap.get(t.billDiscountById) ?? null : null,
          approvedBy: t.billDiscountApprovedById ? staffMap.get(t.billDiscountApprovedById) ?? null : null
        });
      }
    }

    items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const sum = (kind: string) => items.filter((i) => i.type === kind).reduce((acc, i) => acc + i.amount, 0);

    return {
      from: r.from,
      to: r.to,
      count: items.length,
      totalAmount: items.reduce((acc, i) => acc + i.amount, 0),
      voidAmount: sum('VOID'),
      discountAmount: sum('DISCOUNT') + sum('BILL_DISCOUNT'),
      items,
      people: [...store.staff]
        .sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi'))
        .map((s) => ({ id: s.id, fullName: s.fullName }))
    };
  },

  topItems(queryString: string) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    const r = resolveRange(queryString, 7, 31);
    const by = r.params.get('by') === 'revenue' ? 'revenue' : 'qty';
    const limit = Math.max(1, Math.min(50, Number(r.params.get('limit') || 10)));

    const paidTabIds = new Set(
      store.tabs
        .filter((t) => {
          if (t.status !== 'PAID' || !t.closedAt) return false;
          const ms = new Date(t.closedAt).getTime();
          return ms >= r.startMs && ms < r.endMs;
        })
        .map((t) => t.id)
    );
    const roundToTab = new Map(store.rounds.map((rd) => [rd.id, rd.tabId]));
    const itemMap = new Map(store.menuItems.map((m) => [m.id, m]));
    const agg = new Map<number, { menuItemId: number; name: string; qty: number; revenue: number }>();

    for (const l of store.lines) {
      const tabId = roundToTab.get(l.roundId);
      if (!tabId || !paidTabIds.has(tabId)) continue;
      const cur = agg.get(l.menuItemId) ?? {
        menuItemId: l.menuItemId,
        name: itemMap.get(l.menuItemId)?.name ?? `Món #${l.menuItemId}`,
        qty: 0,
        revenue: 0
      };
      if (l.lineType === 'NORMAL' || l.lineType === 'VOID') cur.qty += l.qty;
      cur.revenue += l.qty * l.unitPrice;
      agg.set(l.menuItemId, cur);
    }

    const items = [...agg.values()]
      .filter((x) => x.qty > 0)
      .sort((a, b) =>
        by === 'revenue'
          ? b.revenue - a.revenue || b.qty - a.qty
          : b.qty - a.qty || b.revenue - a.revenue
      )
      .slice(0, limit);

    return { from: r.from, to: r.to, by, items };
  },

  hourly(queryString: string) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    const r = resolveRange(queryString, 7, 31);

    const hours = Array.from({ length: 24 }, (_, hour) => ({ hour, revenue: 0, bills: 0 }));
    for (const p of store.payments) {
      const d = new Date(p.createdAt);
      const ms = d.getTime();
      if (ms >= r.startMs && ms < r.endMs) hours[vnHour(d)].revenue += p.amount;
    }
    for (const t of store.tabs) {
      if (t.status !== 'PAID' || !t.closedAt) continue;
      const d = new Date(t.closedAt);
      const ms = d.getTime();
      if (ms >= r.startMs && ms < r.endMs) hours[vnHour(d)].bills += 1;
    }

    return {
      from: r.from,
      to: r.to,
      days: daysInclusive(r.from, r.to),
      hours
    };
  }
};
