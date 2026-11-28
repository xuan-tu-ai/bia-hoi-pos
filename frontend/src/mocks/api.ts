import { mockLogin } from './auth.ts';
import { getStoredSession } from '../lib/storage.ts';
import { mockPosBackend } from './tabs.ts';
import type {
  ReportHourlyResponse,
  ReportKegLoss,
  ReportSummary,
  ReportTopItemsResponse,
  ReportVoidsResponse
} from '../types/index.ts';

const reportSummary: ReportSummary = {
  generatedAt: new Date().toISOString(),
  revenue: { value: 12840000, yesterday: 11200000, changePercent: 14.6 },
  openAmount: { value: 6420000, yesterday: 5900000, changePercent: 8.8 },
  occupiedTables: { value: 20, total: 80, yesterday: 18, changePercent: 11.1 },
  bills: { value: 42, yesterday: 38, changePercent: 10.5 },
  hourly: Array.from({ length: 24 }, (_, hour) => ({
    hour,
    today: hour >= 10 && hour <= 22 ? (hour - 8) * 180000 : 0,
    yesterday: hour >= 10 && hour <= 22 ? (hour - 8) * 150000 : 0
  })),
  paymentSplit: { cash: 7940000, transfer: 4900000 }
};

const kegLoss: ReportKegLoss = {
  from: '2026-11-01',
  to: '2026-11-28',
  threshold: 5,
  totalLossLiters: 5.2,
  totalLossAmount: 156000,
  kegs: [
    {
      kegId: 3,
      code: 'KEG-0003',
      beerName: 'Bia hơi Hà Nội',
      tapName: 'Vòi 1',
      capacityMl: 50000,
      soldMl: 46000,
      lossMl: 4000,
      lossPercent: 8,
      lossAmount: 120000,
      tappedAt: '2026-11-24T02:00:00.000Z',
      emptiedAt: '2026-11-26T16:59:00.000Z',
      durationMinutes: 3779,
      overThreshold: true
    },
    {
      kegId: 2,
      code: 'KEG-0002',
      beerName: 'Bia hơi Hà Nội',
      tapName: 'Vòi 2',
      capacityMl: 50000,
      soldMl: 48800,
      lossMl: 1200,
      lossPercent: 2.4,
      lossAmount: 36000,
      tappedAt: '2026-11-21T02:00:00.000Z',
      emptiedAt: '2026-11-24T16:59:00.000Z',
      durationMinutes: 5219,
      overThreshold: false
    }
  ]
};

const voidsReport: ReportVoidsResponse = {
  from: '2026-11-22',
  to: '2026-11-28',
  count: 2,
  totalAmount: 58500,
  voidAmount: 45000,
  discountAmount: 13500,
  items: [
    {
      id: 'L1',
      type: 'VOID',
      createdAt: new Date().toISOString(),
      tabId: 301,
      tableCode: '12',
      itemName: 'Khoai tây chiên',
      qty: 1,
      amount: 45000,
      reason: 'CUSTOMER_CHANGED_MIND',
      note: null,
      requestedBy: { id: 2, fullName: 'Nguyễn Thị Lan' },
      approvedBy: { id: 4, fullName: 'Lê Văn Hùng' }
    },
    {
      id: 'L2',
      type: 'DISCOUNT',
      createdAt: new Date().toISOString(),
      tabId: 302,
      tableCode: '8',
      itemName: 'Mực nướng',
      qty: null,
      amount: 13500,
      reason: 'DEFECTIVE',
      note: 'Món ra chậm',
      requestedBy: { id: 2, fullName: 'Nguyễn Thị Lan' },
      approvedBy: { id: 4, fullName: 'Lê Văn Hùng' }
    }
  ],
  people: [
    { id: 2, fullName: 'Nguyễn Thị Lan' },
    { id: 4, fullName: 'Lê Văn Hùng' }
  ]
};

const topItemsReport: ReportTopItemsResponse = {
  from: '2026-11-22',
  to: '2026-11-28',
  by: 'qty',
  items: [
    { menuItemId: 1, name: 'Bia hơi cốc 0,5L', qty: 1284, revenue: 19260000 },
    { menuItemId: 2, name: 'Ca bia 1,5L', qty: 430, revenue: 18060000 },
    { menuItemId: 5, name: 'Chân gà nướng', qty: 186, revenue: 12834000 }
  ]
};

const hourlyReport: ReportHourlyResponse = {
  from: '2026-11-22',
  to: '2026-11-28',
  days: 7,
  hours: Array.from({ length: 24 }, (_, hour) => ({
    hour,
    revenue: hour >= 10 && hour <= 22 ? (hour - 8) * 350000 : 0,
    bills: hour >= 10 && hour <= 22 ? hour - 8 : 0
  }))
};

function parseBody(options: RequestInit) {
  return typeof options.body === 'string'
    ? (JSON.parse(options.body) as Record<string, unknown>)
    : {};
}

export async function mockApiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const body = parseBody(options);
  const userName = getStoredSession()?.user.name ?? 'Nguyễn Thị Lan';

  if (path === '/auth/login' && method === 'POST') {
    const session = await mockLogin(String(body.email ?? ''), String(body.password ?? ''));
    const roleMap = { staff: 'COUNTER', manager: 'SHIFT_MANAGER', owner: 'OWNER' } as const;
    return {
      token: session.token,
      user: {
        id: 2,
        fullName: session.user.name,
        email: session.user.email,
        role: roleMap[session.user.role]
      }
    } as T;
  }

  if (path === '/auth/me' && method === 'GET') {
    const user = getStoredSession()?.user;
    if (!user) return null as T;
    const roleMap = { staff: 'COUNTER', manager: 'SHIFT_MANAGER', owner: 'OWNER' } as const;
    return { id: 2, fullName: user.name, email: user.email, role: roleMap[user.role] } as T;
  }

  if (path.startsWith('/reports/today')) return reportSummary as T;
  if (path.startsWith('/reports/keg-loss')) return kegLoss as T;
  if (path.startsWith('/reports/voids')) return voidsReport as T;
  if (path.startsWith('/reports/top-items')) return topItemsReport as T;
  if (path.startsWith('/reports/hourly')) return hourlyReport as T;

  if (path === '/menu') return mockPosBackend.groupedMenu() as T;
  if (path.startsWith('/areas') && method === 'GET') return mockPosBackend.areasWithTables() as T;
  if (path === '/tabs/summary') return mockPosBackend.summary() as T;
  if (path === '/tabs' && method === 'POST') {
    return mockPosBackend.openTab(
      Number(body.tableId),
      body.guestCount != null ? Number(body.guestCount) : null,
      userName
    ) as T;
  }

  const tabMatch = path.match(/^\/tabs\/(\d+)$/);
  if (tabMatch && method === 'GET') {
    return mockPosBackend.getTab(Number(tabMatch[1])) as T;
  }

  const roundMatch = path.match(/^\/tabs\/(\d+)\/rounds$/);
  if (roundMatch && method === 'POST') {
    return mockPosBackend.sendRound(
      Number(roundMatch[1]),
      (body.items as Array<{ menuItemId: number; qty: number; note?: string | null }>) ?? [],
      userName
    ) as T;
  }

  const provMatch = path.match(/^\/tabs\/(\d+)\/provisional$/);
  if (provMatch && method === 'POST') {
    return mockPosBackend.provisional(Number(provMatch[1]), userName) as T;
  }

  const qrMatch = path.match(/^\/tabs\/(\d+)\/vietqr/);
  if (qrMatch && method === 'GET') {
    const q = new URLSearchParams(path.split('?')[1] ?? '');
    const amt = q.get('amount');
    return mockPosBackend.vietqr(Number(qrMatch[1]), amt ? Number(amt) : undefined) as T;
  }

  const payMatch = path.match(/^\/tabs\/(\d+)\/pay$/);
  if (payMatch && method === 'POST') {
    return mockPosBackend.pay(Number(payMatch[1]), body, userName) as T;
  }

  const moveMergeMatch = path.match(/^\/tabs\/(\d+)\/(move|merge)$/);
  if (moveMergeMatch && method === 'POST') {
    return mockPosBackend.moveOrMerge(
      Number(moveMergeMatch[1]),
      Number(body.targetTableId),
      moveMergeMatch[2] === 'merge'
    ) as T;
  }

  const adjustMatch = path.match(/^\/order-lines\/(\d+)\/(void|discount)$/);
  if (adjustMatch && method === 'POST') {
    return mockPosBackend.adjustLine(
      Number(adjustMatch[1]),
      adjustMatch[2] as 'void' | 'discount',
      body,
      userName
    ) as T;
  }

  if (path === '/shifts/current') return null as T;
  if (path === '/shifts') return [] as T;
  if (path === '/taps') return { taps: [], inStockKegs: [] } as T;
  if (path.startsWith('/kegs') && method === 'GET') {
    return { summary: { inStock: 0, tapped: 0, empty: 0 }, items: [] } as T;
  }
  if (method === 'GET') return [] as T;

  throw new Error(`Chế độ mock chưa hỗ trợ thao tác này: ${method} ${path}`);
}
