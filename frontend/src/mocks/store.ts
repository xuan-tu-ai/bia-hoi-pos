import { cacheService } from '../lib/storage.ts';
import type { BackendRole, KegStatus, LineType, PaymentMethod } from '../types/index.ts';

const STORAGE_KEY = 'pos-backend-mock-v3';
const VN_OFFSET_MS = 7 * 3600_000;

export function vnYmd(date: Date = new Date()): string {
  return new Date(date.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

export function vnCompactYmd(date: Date = new Date()): string {
  return vnYmd(date).replace(/-/g, '');
}

export function vnHour(date: Date): number {
  return new Date(date.getTime() + VN_OFFSET_MS).getUTCHours();
}

export function vnWeekdayAndHhmm(date: Date = new Date()): { day: number; hhmm: string } {
  const vn = new Date(date.getTime() + VN_OFFSET_MS);
  const utcDay = vn.getUTCDay();
  const day = utcDay === 0 ? 7 : utcDay;
  const hh = String(vn.getUTCHours()).padStart(2, '0');
  const mm = String(vn.getUTCMinutes()).padStart(2, '0');
  return { day, hhmm: `${hh}:${mm}` };
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 3600_000);
}

export function startOfVnDay(date: Date = new Date()): Date {
  const ymd = vnYmd(date);
  return new Date(`${ymd}T00:00:00+07:00`);
}

export function vnDayRange(ymd: string): { start: Date; end: Date } {
  const start = new Date(`${ymd}T00:00:00+07:00`);
  return { start, end: addDays(start, 1) };
}

export function daysInclusive(fromYmd: string, toYmd: string): number {
  const a = new Date(`${fromYmd}T00:00:00Z`).getTime();
  const b = new Date(`${toYmd}T00:00:00Z`).getTime();
  return Math.floor((b - a) / 86_400_000) + 1;
}

export interface MockStaff {
  id: number;
  fullName: string;
  email: string;
  password: string;
  role: BackendRole;
  pin: string | null;
  active: boolean;
  createdAt: string;
}

export interface MockArea {
  id: number;
  name: string;
  sortOrder: number;
  active: boolean;
}

export interface MockTable {
  id: number;
  areaId: number;
  code: string;
  sortOrder: number;
  active: boolean;
}

export interface MockStation {
  id: number;
  name: string;
  sortOrder: number;
}

export interface MockMenuGroup {
  id: number;
  name: string;
  sortOrder: number;
}

export interface MockMenuItem {
  id: number;
  groupId: number;
  name: string;
  shortcut: string;
  price: number;
  unit: string;
  stationId: number;
  beerVolumeMl: number | null;
  defaultTapId: number | null;
  available: boolean;
  active: boolean;
  sortOrder: number;
}

export interface MockHappyHour {
  id: number;
  name: string;
  weekdays: number[];
  startTime: string;
  endTime: string;
  enabled: boolean;
  prices: Array<{ menuItemId: number; price: number }>;
}

export interface MockTap {
  id: number;
  name: string;
  sortOrder: number;
  currentKegId: number | null;
}

export interface MockKeg {
  id: number;
  code: string;
  beerName: string;
  capacityMl: number;
  cost: number;
  receivedAt: string;
  status: KegStatus;
  tapId: number | null;
  tappedAt: string | null;
  emptiedAt: string | null;
  soldMl: number | null;
}

export interface MockOrderLine {
  id: number;
  roundId: number;
  menuItemId: number;
  qty: number;
  unitPrice: number;
  note: string | null;
  lineType: LineType;
  refLineId: number | null;
  reason: string | null;
  requestedById: number | null;
  approvedById: number | null;
  tapId: number | null;
  kegId: number | null;
  createdAt: string;
}

export interface MockOrderRound {
  id: number;
  tabId: number;
  createdAt: string;
  createdById: number;
}

export interface MockPayment {
  id: number;
  tabId: number;
  method: PaymentMethod;
  amount: number;
  receivedById: number;
  createdAt: string;
}

export interface MockBillPrint {
  id: number;
  tabId: number;
  kind: 'PROVISIONAL' | 'FINAL';
  printNo: number;
  printedAt: string;
}

export interface MockTab {
  id: number;
  tableId: number;
  guestCount: number | null;
  status: 'OPEN' | 'PAID' | 'MERGED';
  openedAt: string;
  openedById: number;
  closedAt: string | null;
  billNo: string | null;
  billDiscount: number;
  mergedIntoId: number | null;
  billDiscountReason: string | null;
  billDiscountNote: string | null;
  billDiscountById: number | null;
  billDiscountApprovedById: number | null;
}

export interface MockShift {
  id: number;
  staffId: number;
  openedAt: string;
  openingCash: number;
  closedAt: string | null;
  closedById: number | null;
  countedCash: number | null;
  cashSales: number | null;
  transferSales: number | null;
}

export interface MockStore {
  nextId: number;
  staff: MockStaff[];
  areas: MockArea[];
  tables: MockTable[];
  stations: MockStation[];
  menuGroups: MockMenuGroup[];
  menuItems: MockMenuItem[];
  happyHours: MockHappyHour[];
  taps: MockTap[];
  kegs: MockKeg[];
  tabs: MockTab[];
  rounds: MockOrderRound[];
  lines: MockOrderLine[];
  payments: MockPayment[];
  prints: MockBillPrint[];
  shifts: MockShift[];
}

export function isHappyHourActive(h: Pick<MockHappyHour, 'enabled' | 'weekdays' | 'startTime' | 'endTime'>, at = new Date()): boolean {
  if (!h.enabled) return false;
  const { day, hhmm } = vnWeekdayAndHhmm(at);
  if (!h.weekdays.includes(day)) return false;
  if (h.startTime <= h.endTime) {
    return hhmm >= h.startTime && hhmm < h.endTime;
  }
  return hhmm >= h.startTime || hhmm < h.endTime;
}

export function loadHappyPriceMap(store: MockStore, at = new Date()): Map<number, number> {
  const prices = new Map<number, number>();
  for (const h of store.happyHours) {
    if (!isHappyHourActive(h, at)) continue;
    for (const p of h.prices) {
      const prev = prices.get(p.menuItemId);
      if (prev === undefined || p.price < prev) prices.set(p.menuItemId, p.price);
    }
  }
  return prices;
}

function createInitialStore(): MockStore {
  let seq = 1;
  const nid = () => seq++;

  const now = new Date();
  const today = startOfVnDay(now);
  const HOUR = 3600_000;
  const MIN = 60_000;

  let rng = 20261024;
  const rand = () => {
    rng |= 0;
    rng = (rng + 0x6d2b79f5) | 0;
    let t = Math.imul(rng ^ (rng >>> 15), 1 | rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
  const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];

  const staff: MockStaff[] = [
    { id: 1, fullName: 'Nguyễn Thị Lan', email: 'lan@biahoi.vn', password: '123456', role: 'COUNTER', pin: null, active: true, createdAt: addDays(today, -30).toISOString() },
    { id: 2, fullName: 'Trần Văn Minh', email: 'minh@biahoi.vn', password: '123456', role: 'COUNTER', pin: null, active: true, createdAt: addDays(today, -30).toISOString() },
    { id: 3, fullName: 'Lê Văn Hùng', email: 'hung@biahoi.vn', password: '123456', role: 'SHIFT_MANAGER', pin: '1234', active: true, createdAt: addDays(today, -30).toISOString() },
    { id: 4, fullName: 'Phạm Thị Hoa', email: 'hoa@biahoi.vn', password: '123456', role: 'OWNER', pin: '9999', active: true, createdAt: addDays(today, -30).toISOString() },
    { id: 5, fullName: 'Đỗ Minh Khoa', email: 'khoa@biahoi.vn', password: '123456', role: 'COUNTER', pin: null, active: false, createdAt: addDays(today, -30).toISOString() }
  ];

  const areas: MockArea[] = [
    { id: 1, name: 'Trong nhà', sortOrder: 1, active: true },
    { id: 2, name: 'Sân', sortOrder: 2, active: true },
    { id: 3, name: 'Tầng 2', sortOrder: 3, active: true }
  ];

  const tables: MockTable[] = [];
  const areaRanges = [
    { areaId: 1, from: 1, to: 30 },
    { areaId: 2, from: 31, to: 60 },
    { areaId: 3, from: 61, to: 80 }
  ];
  for (const r of areaRanges) {
    for (let n = r.from; n <= r.to; n++) {
      tables.push({ id: n, areaId: r.areaId, code: String(n), sortOrder: n, active: true });
    }
  }

  const stations: MockStation[] = [
    { id: 1, name: 'Quầy rót bia', sortOrder: 1 },
    { id: 2, name: 'Bếp nướng', sortOrder: 2 },
    { id: 3, name: 'Bếp chiên', sortOrder: 3 }
  ];

  const menuGroups: MockMenuGroup[] = [
    { id: 1, name: 'Bia', sortOrder: 1 },
    { id: 2, name: 'Đồ nướng', sortOrder: 2 },
    { id: 3, name: 'Đồ chiên', sortOrder: 3 },
    { id: 4, name: 'Đồ nhắm', sortOrder: 4 }
  ];

  const itemSeed: Array<[number, string, string, number, string, number, number | null, number | null, boolean?]> = [
    [1, 'Bia hơi cốc 0,5L', 'b', 15000, 'cốc', 1, 500, 1],
    [1, 'Ca bia 1,5L', 'ca', 42000, 'ca', 1, 1500, 1],
    [1, 'Tháp bia 3L', 'thap', 80000, 'tháp', 1, 3000, 2],
    [1, 'Bia chai Hà Nội', 'bhn', 20000, 'chai', 1, null, null],
    [1, 'Bia Tiger bạc', 'tiger', 25000, 'lon', 1, null, null],
    [1, 'Nước ngọt', 'nn', 15000, 'lon', 1, null, null],
    [1, 'Nước suối', 'ns', 10000, 'chai', 1, null, null],
    [1, 'Trà đá', 'tra', 5000, 'cốc', 1, null, null],
    [2, 'Ngô nướng', 'ngo', 25000, 'bắp', 2, null, null],
    [2, 'Chân gà nướng', 'cg', 69000, 'đĩa', 2, null, null],
    [2, 'Cánh gà nướng', 'canh', 79000, 'đĩa', 2, null, null],
    [2, 'Mực nướng', 'muc', 129000, 'con', 2, null, null],
    [2, 'Ba chỉ nướng', 'bachi', 89000, 'đĩa', 2, null, null],
    [2, 'Nem chua nướng', 'nem', 45000, 'đĩa', 2, null, null],
    [2, 'Sườn nướng', 'suon', 99000, 'đĩa', 2, null, null],
    [2, 'Đậu bắp nướng', 'daubap', 35000, 'đĩa', 2, null, null, false],
    [3, 'Khoai tây chiên', 'khoai', 39000, 'đĩa', 3, null, null],
    [3, 'Đậu rán', 'dau', 35000, 'đĩa', 3, null, null],
    [3, 'Nem rán', 'nemran', 59000, 'đĩa', 3, null, null],
    [3, 'Cá chiên giòn', 'cachien', 89000, 'đĩa', 3, null, null],
    [3, 'Ngô chiên bơ', 'ngochien', 45000, 'đĩa', 3, null, null],
    [3, 'Chả cá chiên', 'chaca', 79000, 'đĩa', 3, null, null, false],
    [3, 'Mực rim me', 'mucrim', 69000, 'đĩa', 3, null, null],
    [4, 'Lạc rang', 'lac', 15000, 'đĩa', 1, null, null],
    [4, 'Khăn lạnh', 'khan', 2000, 'cái', 1, null, null],
    [4, 'Dưa chuột', 'dua', 20000, 'đĩa', 1, null, null],
    [4, 'Bò khô', 'bokho', 59000, 'đĩa', 1, null, null],
    [4, 'Nộm sứa', 'nom', 59000, 'đĩa', 3, null, null],
    [4, 'Đậu phộng da cá', 'dauphong', 20000, 'đĩa', 1, null, null]
  ];

  const menuItems: MockMenuItem[] = itemSeed.map(([groupId, name, shortcut, price, unit, stationId, beerVolumeMl, defaultTapId, avail], idx) => ({
    id: idx + 1,
    groupId,
    name,
    shortcut,
    price,
    unit,
    stationId,
    beerVolumeMl,
    defaultTapId,
    available: avail ?? true,
    active: true,
    sortOrder: idx + 1
  }));

  const happyHours: MockHappyHour[] = [
    {
      id: 1,
      name: 'Giờ vàng chiều',
      weekdays: [1, 2, 3, 4, 5],
      startTime: '16:00',
      endTime: '18:00',
      enabled: true,
      prices: [
        { menuItemId: 1, price: 12000 },
        { menuItemId: 2, price: 36000 }
      ]
    }
  ];

  const taps: MockTap[] = [
    { id: 1, name: 'Vòi 1', sortOrder: 1, currentKegId: null },
    { id: 2, name: 'Vòi 2', sortOrder: 2, currentKegId: null }
  ];

  const kegPlans = [
    { tap: 1, capacityMl: 50000, cost: 1500000, fromDay: 7, toDay: 5, soldMl: 48500 },
    { tap: 2, capacityMl: 50000, cost: 1500000, fromDay: 7, toDay: 4, soldMl: 48000 },
    { tap: 1, capacityMl: 50000, cost: 1500000, fromDay: 4, toDay: 2, soldMl: 46000 },
    { tap: 2, capacityMl: 30000, cost: 900000, fromDay: 3, toDay: 1, soldMl: 27000 },
    { tap: 1, capacityMl: 50000, cost: 1500000, fromDay: 1, toDay: 1, soldMl: 49000 }
  ];

  const kegs: MockKeg[] = [];
  let kegNo = 1;
  const nextKegCode = () => `KEG-${String(kegNo++).padStart(4, '0')}`;

  for (const p of kegPlans) {
    kegs.push({
      id: kegNo,
      code: nextKegCode(),
      beerName: 'Bia hơi Hà Nội',
      capacityMl: p.capacityMl,
      cost: p.cost,
      receivedAt: addDays(today, -p.fromDay - 1).toISOString(),
      status: 'EMPTY',
      tapId: p.tap,
      tappedAt: new Date(addDays(today, -p.fromDay).getTime() + 9 * HOUR).toISOString(),
      emptiedAt: new Date(addDays(today, -p.toDay).getTime() + 23 * HOUR + 59 * MIN).toISOString(),
      soldMl: p.soldMl
    });
  }

  const tappedToday = new Date(Math.min(today.getTime() + 9 * HOUR, now.getTime() - 4 * HOUR));
  const currentKegId: Record<1 | 2, number> = { 1: 0, 2: 0 };
  for (const tapId of [1, 2] as const) {
    const id = kegNo;
    currentKegId[tapId] = id;
    kegs.push({
      id,
      code: nextKegCode(),
      beerName: 'Bia hơi Hà Nội',
      capacityMl: 50000,
      cost: 1500000,
      receivedAt: addDays(today, -1).toISOString(),
      status: 'TAPPED',
      tapId,
      tappedAt: tappedToday.toISOString(),
      emptiedAt: null,
      soldMl: null
    });
    taps[tapId - 1].currentKegId = id;
  }

  for (let i = 0; i < 4; i++) {
    kegs.push({
      id: kegNo,
      code: nextKegCode(),
      beerName: 'Bia hơi Hà Nội',
      capacityMl: 50000,
      cost: 1500000,
      receivedAt: addDays(today, -1).toISOString(),
      status: 'IN_STOCK',
      tapId: null,
      tappedAt: null,
      emptiedAt: null,
      soldMl: null
    });
  }

  seq = 100;
  const tabs: MockTab[] = [];
  const rounds: MockOrderRound[] = [];
  const lines: MockOrderLine[] = [];
  const payments: MockPayment[] = [];
  const prints: MockBillPrint[] = [];

  const foodItems = menuItems.filter((i) => !i.beerVolumeMl && i.available);
  const beerCup = menuItems[0];
  const beerTower = menuItems[2];
  const cashiers = [1, 2, 3];
  const reasons = ['CUSTOMER_CHANGED_MIND', 'OUT_OF_STOCK', 'WRONG_ENTRY', 'DEFECTIVE'] as const;

  function seedTab(tableId: number, openedAt: Date, closedAt: Date | null, provisional = false, keg1Qty = 0, keg2Qty = 0) {
    const tabId = nid();
    const cashier = pick(cashiers);
    const guestCount = int(2, 8);
    const tab: MockTab = {
      id: tabId,
      tableId,
      guestCount,
      status: closedAt ? 'PAID' : 'OPEN',
      openedAt: openedAt.toISOString(),
      openedById: cashier,
      closedAt: closedAt ? closedAt.toISOString() : null,
      billNo: closedAt ? `HD-${vnCompactYmd(openedAt)}-${String(tabId).padStart(4, '0')}` : null,
      billDiscount: 0,
      mergedIntoId: null,
      billDiscountReason: null,
      billDiscountNote: null,
      billDiscountById: null,
      billDiscountApprovedById: null
    };
    tabs.push(tab);

    const roundId = nid();
    const rTime = new Date(openedAt.getTime() + 2 * MIN).toISOString();
    rounds.push({ id: roundId, tabId, createdAt: rTime, createdById: cashier });

    const createdLines: MockOrderLine[] = [];
    const f1 = pick(foodItems);
    const l1: MockOrderLine = {
      id: nid(),
      roundId,
      menuItemId: f1.id,
      qty: int(1, 2),
      unitPrice: f1.price,
      note: null,
      lineType: 'NORMAL',
      refLineId: null,
      reason: null,
      requestedById: null,
      approvedById: null,
      tapId: null,
      kegId: null,
      createdAt: rTime
    };
    lines.push(l1);
    createdLines.push(l1);

    if (keg1Qty > 0) {
      const lb: MockOrderLine = {
        id: nid(),
        roundId,
        menuItemId: beerCup.id,
        qty: keg1Qty,
        unitPrice: beerCup.price,
        note: null,
        lineType: 'NORMAL',
        refLineId: null,
        reason: null,
        requestedById: null,
        approvedById: null,
        tapId: 1,
        kegId: currentKegId[1],
        createdAt: rTime
      };
      lines.push(lb);
    }

    if (keg2Qty > 0) {
      const lt: MockOrderLine = {
        id: nid(),
        roundId,
        menuItemId: beerTower.id,
        qty: keg2Qty,
        unitPrice: beerTower.price,
        note: null,
        lineType: 'NORMAL',
        refLineId: null,
        reason: null,
        requestedById: null,
        approvedById: null,
        tapId: 2,
        kegId: currentKegId[2],
        createdAt: rTime
      };
      lines.push(lt);
    }

    if (closedAt && rand() < 0.2) {
      const adjTime = new Date(openedAt.getTime() + 10 * MIN).toISOString();
      if (l1.qty > 1) {
        lines.push({
          id: nid(),
          roundId,
          menuItemId: l1.menuItemId,
          qty: -1,
          unitPrice: l1.unitPrice,
          note: null,
          lineType: 'VOID',
          refLineId: l1.id,
          reason: pick(reasons),
          requestedById: cashier,
          approvedById: 3,
          tapId: null,
          kegId: null,
          createdAt: adjTime
        });
      } else {
        lines.push({
          id: nid(),
          roundId,
          menuItemId: l1.menuItemId,
          qty: 1,
          unitPrice: -5000,
          note: 'Món ra chậm',
          lineType: 'DISCOUNT',
          refLineId: l1.id,
          reason: 'DEFECTIVE',
          requestedById: cashier,
          approvedById: 3,
          tapId: null,
          kegId: null,
          createdAt: adjTime
        });
      }
    }

    if (provisional) {
      prints.push({ id: nid(), tabId, kind: 'PROVISIONAL', printNo: 1, printedAt: new Date(now.getTime() - 5 * MIN).toISOString() });
    }

    if (closedAt) {
      const sub = lines.filter((x) => x.roundId === roundId).reduce((s, x) => s + x.qty * x.unitPrice, 0);
      const disc = rand() < 0.12 ? Math.round((sub * 0.1) / 1000) * 1000 : 0;
      const tot = Math.max(0, sub - disc);
      tab.billDiscount = disc;
      if (disc > 0) {
        tab.billDiscountReason = 'OTHER';
        tab.billDiscountNote = 'Khách quen';
        tab.billDiscountById = cashier;
        tab.billDiscountApprovedById = 4;
      }
      const payMethod: PaymentMethod = rand() < 0.65 ? 'CASH' : 'TRANSFER';
      payments.push({ id: nid(), tabId, method: payMethod, amount: tot, receivedById: cashier, createdAt: closedAt.toISOString() });
      prints.push({ id: nid(), tabId, kind: 'FINAL', printNo: 1, printedAt: closedAt.toISOString() });
    }
  }

  for (let d = 7; d >= 1; d--) {
    const dayStart = addDays(today, -d);
    for (let i = 0; i < 16; i++) {
      const opened = new Date(dayStart.getTime() + (10 + (i % 12)) * HOUR + int(5, 45) * MIN);
      const closed = new Date(opened.getTime() + int(35, 90) * MIN);
      seedTab(int(1, 80), opened, closed, false, 0, 0);
    }
  }

  const openStart = Math.max(tappedToday.getTime() + 10 * MIN, today.getTime() + 10 * HOUR);
  const latestClose = now.getTime() - 15 * MIN;
  if (latestClose > openStart) {
    for (let i = 0; i < 8; i++) {
      const opened = new Date(openStart + Math.floor(((latestClose - openStart) * i) / 9));
      const closed = new Date(Math.min(opened.getTime() + 45 * MIN, latestClose));
      seedTab(int(21, 80), opened, closed, false, 3, i % 3 === 0 ? 1 : 0);
    }
  }

  for (let i = 0; i < 20; i++) {
    const tableId = i + 1;
    const opened = new Date(Math.max(now.getTime() - (i * 8 + 15) * MIN, tappedToday.getTime() + 5 * MIN));
    seedTab(tableId, opened, null, i < 3, i < 12 ? 2 + (i % 3) : 0, i % 4 === 0 ? 1 : 0);
  }

  const shifts: MockShift[] = [];
  for (let d = 3; d >= 1; d--) {
    const openedAt = new Date(addDays(today, -d).getTime() + 9 * HOUR + 30 * MIN);
    const closedAt = new Date(addDays(today, -d).getTime() + 23 * HOUR + 59 * MIN);
    const dayPays = payments.filter((p) => {
      const t = new Date(p.createdAt).getTime();
      return t >= openedAt.getTime() && t < closedAt.getTime();
    });
    const cashSales = dayPays.filter((p) => p.method === 'CASH').reduce((s, p) => s + p.amount, 0);
    const transferSales = dayPays.filter((p) => p.method === 'TRANSFER').reduce((s, p) => s + p.amount, 0);
    const openingCash = 2_000_000;
    shifts.push({
      id: 4 - d,
      staffId: 3,
      openedAt: openedAt.toISOString(),
      openingCash,
      closedAt: closedAt.toISOString(),
      closedById: 3,
      countedCash: openingCash + cashSales,
      cashSales,
      transferSales
    });
  }

  return {
    nextId: seq + 50,
    staff,
    areas,
    tables,
    stations,
    menuGroups,
    menuItems,
    happyHours,
    taps,
    kegs,
    tabs,
    rounds,
    lines,
    payments,
    prints,
    shifts
  };
}

export function getMockStore(): MockStore {
  const existing = cacheService.get<MockStore>(STORAGE_KEY);
  if (existing) return existing;
  const created = createInitialStore();
  cacheService.set(STORAGE_KEY, created);
  return created;
}

export function saveMockStore(store: MockStore): void {
  cacheService.set(STORAGE_KEY, store);
}
