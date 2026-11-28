export type UserRole = 'staff' | 'manager' | 'owner';
export type BackendRole = 'COUNTER' | 'SHIFT_MANAGER' | 'OWNER';
export type TableStatus = 'empty' | 'occupied' | 'provisional';
export type AdjustmentAction = 'void' | 'discount';
export type DiscountType = 'AMOUNT' | 'PERCENT';
export type PaymentMethod = 'CASH' | 'TRANSFER';
export type LineType = 'NORMAL' | 'VOID' | 'DISCOUNT';

export const ADJUSTMENT_REASONS = [
  'Khách đổi ý',
  'Bếp hết món',
  'Nhập nhầm',
  'Món lỗi',
  'Khác'
] as const;
export type AdjustmentReason = (typeof ADJUSTMENT_REASONS)[number];

export type AdjustmentReasonCode =
  | 'CUSTOMER_CHANGED_MIND'
  | 'OUT_OF_STOCK'
  | 'WRONG_ENTRY'
  | 'DEFECTIVE'
  | 'OTHER';

export const ADJUSTMENT_REASON_CODES: Record<AdjustmentReason, AdjustmentReasonCode> = {
  'Khách đổi ý': 'CUSTOMER_CHANGED_MIND',
  'Bếp hết món': 'OUT_OF_STOCK',
  'Nhập nhầm': 'WRONG_ENTRY',
  'Món lỗi': 'DEFECTIVE',
  'Khác': 'OTHER'
};

export const ADJUSTMENT_REASON_LABELS: Record<string, string> = {
  CUSTOMER_CHANGED_MIND: 'Khách đổi ý',
  OUT_OF_STOCK: 'Bếp hết món',
  WRONG_ENTRY: 'Nhập nhầm',
  DEFECTIVE: 'Món lỗi',
  OTHER: 'Khác'
};

export interface User {
  id?: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthSession {
  token: string;
  user: User;
}

export interface AreaTableRef {
  id: number;
  code: string;
  sortOrder: number;
  areaId: number;
}

export interface Area {
  id: number;
  name: string;
  sortOrder: number;
  tables?: AreaTableRef[];
}

export interface MenuItem {
  id: number;
  name: string;
  shortcut: string;
  unit: string;
  category: string;
  groupId: number;
  price: number;
  regularPrice: number;
  isHappyHour: boolean;
  available: boolean;
  stationId: number;
  station: string;
  beerVolumeMl: number | null;
}

export interface OrderLine {
  id: number;
  menuItemId: number;
  name: string;
  unit: string;
  stationId: number;
  station: string;
  quantity: number;
  price: number;
  amount: number;
  note: string | null;
  lineType: LineType;
  refLineId: number | null;
  reason: string | null;
  requestedBy: { id: number; fullName: string } | null;
  approvedBy: { id: number; fullName: string } | null;
  createdAt: string;
  remainingQty?: number;
  discountAmount?: number;
  netAmount?: number;
}

export interface OrderRound {
  id: number;
  sentAt: string;
  staffName: string;
  lines: OrderLine[];
}

export interface KitchenTicket {
  stationId: number;
  stationName: string;
  tableCode: string;
  lines: Array<{ name: string; qty: number; note: string | null }>;
}

export interface DiningTable {
  id: number;
  code: string;
  areaId: number;
  status: TableStatus;
  tabId: number | null;
  guestCount: number | null;
  openedAt: string | null;
  total: number;
}

export interface TabDetail {
  id: number;
  billNo: string;
  status: 'OPEN' | 'PAID' | 'MERGED';
  table: { id: number; code: string; areaId: number; areaName: string };
  guestCount: number | null;
  openedAt: string;
  openedBy: { id: number; fullName: string };
  closedAt: string | null;
  mergedIntoId: number | null;
  provisionalCount: number;
  subtotal: number;
  billDiscount: number;
  total: number;
  rounds: OrderRound[];
}

export interface OrderAdjustment {
  lineId: number;
  action: AdjustmentAction;
  quantity: number;
  discountType: DiscountType;
  discountValue: number;
  reason: AdjustmentReason;
  note: string;
  approverPin?: string;
}

export interface PaymentEntry {
  method: PaymentMethod;
  amount: number;
}

export interface PaymentDetails {
  billDiscount?: {
    type: DiscountType;
    value: number;
    reason?: AdjustmentReasonCode;
    note?: string | null;
  };
  approverPin?: string;
  payments: PaymentEntry[];
}

export interface VietQrInfo {
  url: string;
  amount: number;
  addInfo: string;
  billNo: string;
  bank: string;
  account: string;
  accountName: string;
}

export interface BillLine {
  name: string;
  qty: number;
  unitPrice: number;
  amount: number;
  discount: number;
}

export interface ProvisionalBill {
  tabId: number;
  billNo: string;
  tableCode: string;
  areaName: string;
  guestCount: number | null;
  openedAt: string;
  lines: BillLine[];
  subtotal: number;
  discount: number;
  total: number;
  kind: 'PROVISIONAL';
  printNo: number;
  printedAt: string;
  printedBy: string;
}

export interface CompletedBill {
  tabId: number;
  billNo: string;
  tableCode: string;
  areaName: string;
  guestCount: number | null;
  openedAt: string;
  lines: BillLine[];
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  change: number;
  payments: PaymentEntry[];
  paidAt: string;
  cashier: string;
  kind: 'FINAL';
}

export interface ShiftSummaryBrief {
  id: number;
  openedAt: string;
  openedBy: { id: number; fullName: string };
}

export interface PosData {
  areas: Array<{ id: number; name: string; count: number }>;
  tables: DiningTable[];
  occupied: number;
  totalTables: number;
  openAmount: number;
  shift: ShiftSummaryBrief | null;
}

export interface ShiftRecord {
  id: number;
  staff: { id: number; fullName: string };
  openedAt: string;
  openingCash: number;
  closedAt: string | null;
  closedBy: { id: number; fullName: string } | null;
  countedCash: number | null;
  cashSales: number;
  transferSales: number;
  expectedCash: number;
  difference: number | null;
  status: 'OPEN' | 'CLOSED';
}

export interface TapInfo {
  id: number;
  name: string;
  currentKeg: {
    id: number;
    code: string;
    beerName: string;
    capacityMl: number;
    tappedAt: string | null;
    soldMl: number;
    percent: number;
  } | null;
}

export interface AvailableKeg {
  id: number;
  code: string;
  beerName: string;
  capacityMl: number;
  receivedAt: string;
}

export interface AdminMenuGroup {
  id: number;
  name: string;
  sortOrder: number;
  itemCount: number;
}

export interface AdminKitchenStation {
  id: number;
  name: string;
  sortOrder: number;
}

export interface AdminMenuItem {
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
  group: { id: number; name: string };
  station: { id: number; name: string };
  defaultTap: { id: number; name: string } | null;
}

export interface AdminStaff {
  id: number;
  fullName: string;
  email: string;
  role: BackendRole;
  active: boolean;
  hasPin: boolean;
  createdAt: string;
}

export type KegStatus = 'IN_STOCK' | 'TAPPED' | 'EMPTY';

export interface AdminKeg {
  id: number;
  code: string;
  beerName: string;
  capacityMl: number;
  cost: number;
  receivedAt: string;
  status: KegStatus;
  tap: { id: number; name: string } | null;
  tappedAt: string | null;
  emptiedAt: string | null;
  soldMl: number | null;
}

export interface AdminKegListResponse {
  summary: { inStock: number; tapped: number; empty: number };
  items: AdminKeg[];
}

export interface AdminHappyHourPrice {
  menuItemId: number;
  name: string;
  regularPrice: number;
  price: number;
}

export interface AdminHappyHour {
  id: number;
  name: string;
  weekdays: number[];
  startTime: string;
  endTime: string;
  enabled: boolean;
  activeNow: boolean;
  prices: AdminHappyHourPrice[];
}

export interface ReportMetricValue {
  value: number;
  yesterday: number;
  changePercent: number | null;
}

export interface ReportSummary {
  generatedAt: string;
  revenue: ReportMetricValue;
  openAmount: ReportMetricValue;
  occupiedTables: ReportMetricValue & { total: number };
  bills: ReportMetricValue;
  hourly: Array<{ hour: number; today: number; yesterday: number }>;
  paymentSplit: { cash: number; transfer: number };
}

export interface ReportKegLossItem {
  kegId: number;
  code: string;
  beerName: string;
  tapName: string | null;
  capacityMl: number;
  soldMl: number;
  lossMl: number;
  lossPercent: number;
  lossAmount: number;
  tappedAt: string | null;
  emptiedAt: string | null;
  durationMinutes: number | null;
  overThreshold: boolean;
}

export interface ReportKegLoss {
  from: string;
  to: string;
  threshold: number;
  totalLossLiters: number;
  totalLossAmount: number;
  kegs: ReportKegLossItem[];
}

export interface ReportVoidItem {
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
}

export interface ReportVoidsResponse {
  from: string;
  to: string;
  count: number;
  totalAmount: number;
  voidAmount: number;
  discountAmount: number;
  items: ReportVoidItem[];
  people: Array<{ id: number; fullName: string }>;
}

export interface ReportTopItem {
  menuItemId: number;
  name: string;
  qty: number;
  revenue: number;
}

export interface ReportTopItemsResponse {
  from: string;
  to: string;
  by: 'qty' | 'revenue';
  items: ReportTopItem[];
}

export interface ReportHourlyResponse {
  from: string;
  to: string;
  days: number;
  hours: Array<{ hour: number; revenue: number; bills: number }>;
}
