import { apiRequest } from './client.ts';
import {
  ADJUSTMENT_REASON_CODES,
  type Area,
  type CompletedBill,
  type KitchenTicket,
  type LineType,
  type MenuItem,
  type OrderAdjustment,
  type OrderLine,
  type OrderRound,
  type PaymentDetails,
  type PosData,
  type ProvisionalBill,
  type ShiftSummaryBrief,
  type TabDetail,
  type VietQrInfo
} from '../types/index.ts';

interface TabSummaryApiResponse {
  occupied: number;
  totalTables: number;
  openAmount: number;
  shift: ShiftSummaryBrief | null;
  tables: Array<{
    tableId: number;
    code: string;
    areaId: number;
    status: 'EMPTY' | 'OCCUPIED' | 'PROVISIONAL_PRINTED';
    tabId?: number;
    total?: number;
    guestCount?: number | null;
    openedAt?: string;
  }>;
}

interface MenuGroupApi {
  id: number;
  name: string;
  items: Array<{
    id: number;
    name: string;
    shortcut: string;
    unit: string;
    price: number;
    regularPrice: number;
    isHappyHour: boolean;
    available: boolean;
    stationId: number;
    stationName: string;
    beerVolumeMl: number | null;
  }>;
}

interface TabDetailApi {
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
  rounds: Array<{
    id: number;
    createdAt: string;
    createdBy: { id: number; fullName: string };
    lines: Array<{
      id: number;
      menuItemId: number;
      name: string;
      unit: string;
      stationId: number;
      stationName: string;
      qty: number;
      unitPrice: number;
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
    }>;
  }>;
}

export interface SendRoundResponse {
  round: { id: number; tabId: number; createdAt: string; createdBy: { id: number; fullName: string } };
  tickets: KitchenTicket[];
  tabTotal: number;
}

function mapOrderLine(line: TabDetailApi['rounds'][number]['lines'][number]): OrderLine {
  return {
    id: line.id,
    menuItemId: line.menuItemId,
    name: line.name,
    unit: line.unit,
    stationId: line.stationId,
    station: line.stationName,
    quantity: line.qty,
    price: line.unitPrice,
    amount: line.amount,
    note: line.note,
    lineType: line.lineType,
    refLineId: line.refLineId,
    reason: line.reason,
    requestedBy: line.requestedBy,
    approvedBy: line.approvedBy,
    createdAt: line.createdAt,
    remainingQty: line.remainingQty,
    discountAmount: line.discountAmount,
    netAmount: line.netAmount
  };
}

function mapRound(round: TabDetailApi['rounds'][number]): OrderRound {
  return {
    id: round.id,
    sentAt: round.createdAt,
    staffName: round.createdBy.fullName,
    lines: round.lines.map(mapOrderLine)
  };
}

export async function getPosData(): Promise<PosData> {
  const [summary, areasResponse] = await Promise.all([
    apiRequest<TabSummaryApiResponse>('/tabs/summary'),
    apiRequest<Area[]>('/areas?include=tables')
  ]);

  return {
    areas: areasResponse.map((area) => ({
      id: area.id,
      name: area.name,
      count: area.tables?.length ?? summary.tables.filter((t) => t.areaId === area.id).length
    })),
    tables: summary.tables.map((table) => ({
      id: table.tableId,
      code: table.code,
      areaId: table.areaId,
      status: table.status === 'EMPTY' ? 'empty' : table.status === 'PROVISIONAL_PRINTED' ? 'provisional' : 'occupied',
      tabId: table.tabId ?? null,
      guestCount: table.guestCount ?? null,
      openedAt: table.openedAt ?? null,
      total: table.total ?? 0
    })),
    occupied: summary.occupied,
    totalTables: summary.totalTables,
    openAmount: summary.openAmount,
    shift: summary.shift ?? null
  };
}

export async function getMenu(): Promise<MenuItem[]> {
  const groups = await apiRequest<MenuGroupApi[]>('/menu');
  return groups.flatMap((group) =>
    group.items.map((item) => ({
      id: item.id,
      name: item.name,
      shortcut: item.shortcut,
      unit: item.unit,
      category: group.name,
      groupId: group.id,
      price: item.price,
      regularPrice: item.regularPrice,
      isHappyHour: item.isHappyHour,
      available: item.available,
      stationId: item.stationId,
      station: item.stationName,
      beerVolumeMl: item.beerVolumeMl
    }))
  );
}

export async function getTabDetail(tabId: number): Promise<TabDetail> {
  const detail = await apiRequest<TabDetailApi>(`/tabs/${tabId}`);
  return {
    id: detail.id,
    billNo: detail.billNo,
    status: detail.status,
    table: detail.table,
    guestCount: detail.guestCount,
    openedAt: detail.openedAt,
    openedBy: detail.openedBy,
    closedAt: detail.closedAt,
    mergedIntoId: detail.mergedIntoId,
    provisionalCount: detail.provisionalCount,
    subtotal: detail.subtotal,
    billDiscount: detail.billDiscount,
    total: detail.total,
    rounds: detail.rounds.map(mapRound)
  };
}

export async function openTable(tableId: number, guestCount: number | null) {
  return apiRequest<{ id: number; tableId: number; guestCount: number | null; status: string; openedAt: string }>(
    '/tabs',
    {
      method: 'POST',
      body: JSON.stringify({ tableId, guestCount })
    }
  );
}

export async function addRound(
  tabId: number,
  items: Array<{ menuItemId: number; qty: number; note?: string | null }>
): Promise<SendRoundResponse> {
  return apiRequest<SendRoundResponse>(`/tabs/${tabId}/rounds`, {
    method: 'POST',
    body: JSON.stringify({ items })
  });
}

export async function markProvisional(tabId: number): Promise<ProvisionalBill> {
  return apiRequest<ProvisionalBill>(`/tabs/${tabId}/provisional`, {
    method: 'POST'
  });
}

export async function moveTable(tabId: number, targetTableId: number, merge: boolean) {
  return apiRequest(`/tabs/${tabId}/${merge ? 'merge' : 'move'}`, {
    method: 'POST',
    body: JSON.stringify({ targetTableId })
  });
}

export async function adjustOrderLine(adjustment: OrderAdjustment) {
  const reason = ADJUSTMENT_REASON_CODES[adjustment.reason];
  const note = adjustment.note.trim() || null;
  const approverPin = adjustment.approverPin?.trim();

  if (adjustment.action === 'void') {
    return apiRequest(`/order-lines/${adjustment.lineId}/void`, {
      method: 'POST',
      body: JSON.stringify({
        qty: adjustment.quantity,
        reason,
        note,
        ...(approverPin ? { approverPin } : {})
      })
    });
  }

  return apiRequest(`/order-lines/${adjustment.lineId}/discount`, {
    method: 'POST',
    body: JSON.stringify({
      type: adjustment.discountType,
      value: adjustment.discountValue,
      reason,
      note,
      ...(approverPin ? { approverPin } : {})
    })
  });
}

export async function getVietQr(tabId: number, amount?: number): Promise<VietQrInfo> {
  const query = amount !== undefined && amount > 0 ? `?amount=${Math.round(amount)}` : '';
  return apiRequest<VietQrInfo>(`/tabs/${tabId}/vietqr${query}`);
}

export async function payTable(tabId: number, payment: PaymentDetails): Promise<CompletedBill> {
  const payload = {
    ...(payment.billDiscount && payment.billDiscount.value > 0
      ? { billDiscount: payment.billDiscount }
      : {}),
    ...(payment.approverPin?.trim() ? { approverPin: payment.approverPin.trim() } : {}),
    payments: payment.payments
  };
  return apiRequest<CompletedBill>(`/tabs/${tabId}/pay`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}
