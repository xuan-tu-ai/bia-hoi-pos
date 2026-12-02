import { ApiError } from '../services/client.ts';
import { getStoredSession } from '../lib/storage.ts';
import { mockAdminHandler } from './admin.ts';
import { mockLogin } from './auth.ts';
import { mockReportsHandler } from './reports.ts';
import { mockTabsHandler } from './tabs.ts';

function parseBody(options: RequestInit): Record<string, unknown> {
  if (typeof options.body !== 'string' || !options.body.trim()) return {};
  return JSON.parse(options.body) as Record<string, unknown>;
}

export async function mockApiRequest<T>(fullPath: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const [path, queryString = ''] = fullPath.split('?');
  const body = parseBody(options);

  if (path === '/auth/login' && method === 'POST') {
    const session = await mockLogin(String(body.email ?? ''), String(body.password ?? ''));
    const roleMap = { staff: 'COUNTER', manager: 'SHIFT_MANAGER', owner: 'OWNER' } as const;
    return {
      token: session.token,
      user: {
        id: session.user.id ?? 1,
        fullName: session.user.name,
        email: session.user.email,
        role: roleMap[session.user.role]
      }
    } as T;
  }

  if (path === '/auth/me' && method === 'GET') {
    const user = getStoredSession()?.user;
    if (!user) throw new ApiError('Bạn chưa đăng nhập', 401, 'UNAUTHORIZED');
    const roleMap = { staff: 'COUNTER', manager: 'SHIFT_MANAGER', owner: 'OWNER' } as const;
    return {
      id: user.id ?? 1,
      fullName: user.name,
      email: user.email,
      role: roleMap[user.role]
    } as T;
  }

  // Reports (FR-16 .. FR-19)
  if (path === '/reports/today' && method === 'GET') return mockReportsHandler.today() as T;
  if (path === '/reports/keg-loss' && method === 'GET') return mockReportsHandler.kegLoss(queryString) as T;
  if (path === '/reports/voids' && method === 'GET') return mockReportsHandler.voids(queryString) as T;
  if (path === '/reports/top-items' && method === 'GET') return mockReportsHandler.topItems(queryString) as T;
  if (path === '/reports/hourly' && method === 'GET') return mockReportsHandler.hourly(queryString) as T;

  // Menu & Areas (FR-02, FR-04, FR-12)
  if (path === '/menu' && method === 'GET') return mockTabsHandler.getMenu() as T;
  if (path === '/areas' && method === 'GET') {
    const includeTables = new URLSearchParams(queryString).get('include') === 'tables';
    return mockTabsHandler.listAreas(includeTables) as T;
  }
  if (path === '/areas' && method === 'POST') return mockAdminHandler.createArea(body) as T;
  const areaMatch = path.match(/^\/areas\/(\d+)$/);
  if (areaMatch && method === 'PATCH') return mockAdminHandler.updateArea(Number(areaMatch[1]), body) as T;
  if (areaMatch && method === 'DELETE') {
    mockAdminHandler.deleteArea(Number(areaMatch[1]));
    return undefined as T;
  }
  if (path === '/tables' && method === 'POST') return mockAdminHandler.createTable(body) as T;
  const tableMatch = path.match(/^\/tables\/(\d+)$/);
  if (tableMatch && method === 'PATCH') return mockAdminHandler.updateTable(Number(tableMatch[1]), body) as T;
  if (tableMatch && method === 'DELETE') {
    mockAdminHandler.deleteTable(Number(tableMatch[1]));
    return undefined as T;
  }

  // Tabs & Payments (FR-02 .. FR-08)
  if (path === '/tabs/summary' && method === 'GET') return mockTabsHandler.summary() as T;
  if (path === '/tabs' && method === 'POST') {
    return mockTabsHandler.openTab(
      Number(body.tableId),
      body.guestCount != null ? Number(body.guestCount) : null
    ) as T;
  }
  const tabMatch = path.match(/^\/tabs\/(\d+)$/);
  if (tabMatch && method === 'GET') return mockTabsHandler.getTab(Number(tabMatch[1])) as T;

  const roundMatch = path.match(/^\/tabs\/(\d+)\/rounds$/);
  if (roundMatch && method === 'POST') {
    return mockTabsHandler.sendRound(
      Number(roundMatch[1]),
      (body.items as Array<{ menuItemId: number; qty: number; note?: string | null }>) ?? []
    ) as T;
  }

  const moveMergeMatch = path.match(/^\/tabs\/(\d+)\/(move|merge)$/);
  if (moveMergeMatch && method === 'POST') {
    return mockTabsHandler.moveOrMerge(
      Number(moveMergeMatch[1]),
      Number(body.targetTableId),
      moveMergeMatch[2] === 'merge'
    ) as T;
  }

  const provMatch = path.match(/^\/tabs\/(\d+)\/provisional$/);
  if (provMatch && method === 'POST') return mockTabsHandler.provisional(Number(provMatch[1])) as T;

  const qrMatch = path.match(/^\/tabs\/(\d+)\/vietqr$/);
  if (qrMatch && method === 'GET') {
    const amt = new URLSearchParams(queryString).get('amount');
    return mockTabsHandler.vietqr(Number(qrMatch[1]), amt ? Number(amt) : undefined) as T;
  }

  const payMatch = path.match(/^\/tabs\/(\d+)\/pay$/);
  if (payMatch && method === 'POST') return mockTabsHandler.pay(Number(payMatch[1]), body) as T;

  const adjustMatch = path.match(/^\/order-lines\/(\d+)\/(void|discount)$/);
  if (adjustMatch && method === 'POST') {
    return mockTabsHandler.adjustLine(Number(adjustMatch[1]), adjustMatch[2] as 'void' | 'discount', body) as T;
  }

  // Shifts (FR-09)
  if (path === '/shifts/current' && method === 'GET') return mockTabsHandler.currentShift() as T;
  if (path === '/shifts' && method === 'GET') return mockTabsHandler.listShifts() as T;
  if (path === '/shifts/open' && method === 'POST') return mockTabsHandler.openShift(Number(body.openingCash || 0)) as T;
  const closeShiftMatch = path.match(/^\/shifts\/(\d+)\/close$/);
  if (closeShiftMatch && method === 'POST') {
    return mockTabsHandler.closeShift(Number(closeShiftMatch[1]), Number(body.countedCash || 0)) as T;
  }

  // Taps & Kegs (FR-10, FR-14)
  if (path === '/taps' && method === 'GET') return mockTabsHandler.listTaps() as T;
  const changeKegMatch = path.match(/^\/taps\/(\d+)\/change-keg$/);
  if (changeKegMatch && method === 'POST') {
    return mockTabsHandler.changeKeg(Number(changeKegMatch[1]), Number(body.kegId), Boolean(body.confirm)) as T;
  }
  if (path === '/kegs' && method === 'GET') return mockAdminHandler.listKegs(queryString) as T;
  if (path === '/kegs' && method === 'POST') return mockAdminHandler.receiveKegs(body) as T;

  // Menu Admin (FR-11)
  if (path === '/menu-groups' && method === 'GET') return mockAdminHandler.listMenuGroups() as T;
  if (path === '/menu-groups' && method === 'POST') return mockAdminHandler.createMenuGroup(body) as T;
  const groupMatch = path.match(/^\/menu-groups\/(\d+)$/);
  if (groupMatch && method === 'PATCH') return mockAdminHandler.updateMenuGroup(Number(groupMatch[1]), body) as T;

  if (path === '/kitchen-stations' && method === 'GET') return mockAdminHandler.listStations() as T;
  if (path === '/kitchen-stations' && method === 'POST') return mockAdminHandler.createStation(body) as T;
  const stationMatch = path.match(/^\/kitchen-stations\/(\d+)$/);
  if (stationMatch && method === 'PATCH') return mockAdminHandler.updateStation(Number(stationMatch[1]), body) as T;

  if (path === '/menu-items' && method === 'GET') return mockAdminHandler.listMenuItems(queryString) as T;
  if (path === '/menu-items' && method === 'POST') return mockAdminHandler.createMenuItem(body) as T;
  const itemMatch = path.match(/^\/menu-items\/(\d+)$/);
  if (itemMatch && method === 'PATCH') return mockAdminHandler.updateMenuItem(Number(itemMatch[1]), body) as T;

  // Staff Admin (FR-13)
  if (path === '/staff' && method === 'GET') return mockAdminHandler.listStaff() as T;
  if (path === '/staff' && method === 'POST') return mockAdminHandler.createStaff(body) as T;
  const staffMatch = path.match(/^\/staff\/(\d+)$/);
  if (staffMatch && method === 'PATCH') return mockAdminHandler.updateStaff(Number(staffMatch[1]), body) as T;

  // Happy Hours Admin (FR-15)
  if (path === '/happy-hours' && method === 'GET') return mockAdminHandler.listHappyHours() as T;
  if (path === '/happy-hours' && method === 'POST') return mockAdminHandler.createHappyHour(body) as T;
  const hhMatch = path.match(/^\/happy-hours\/(\d+)$/);
  if (hhMatch && method === 'PATCH') return mockAdminHandler.updateHappyHour(Number(hhMatch[1]), body) as T;
  if (hhMatch && method === 'DELETE') {
    mockAdminHandler.deleteHappyHour(Number(hhMatch[1]));
    return undefined as T;
  }

  throw new ApiError(`Không tìm thấy API: ${method} ${path}`, 404, 'NOT_FOUND');
}
