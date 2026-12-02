import { ApiError } from '../services/client.ts';
import { getStoredSession } from '../lib/storage.ts';
import { getMockStore, type MockStaff, type MockStore } from './store.ts';
import type { AuthSession, BackendRole, User, UserRole } from '../types/index.ts';

const toUiRole: Record<BackendRole, UserRole> = {
  COUNTER: 'staff',
  SHIFT_MANAGER: 'manager',
  OWNER: 'owner'
};

export async function mockLogin(email: string, password: string): Promise<AuthSession> {
  const store = getMockStore();
  const normalized = email.trim().toLocaleLowerCase('vi');
  const account = store.staff.find((item) => item.email.toLowerCase() === normalized);
  if (!account || account.password !== password) {
    throw new ApiError('Email hoặc mật khẩu không đúng', 401, 'INVALID_CREDENTIALS');
  }
  if (!account.active) {
    throw new ApiError('Tài khoản đã bị khóa', 403, 'ACCOUNT_LOCKED');
  }
  const user: User = {
    id: account.id,
    name: account.fullName,
    email: account.email,
    role: toUiRole[account.role]
  };
  return { token: `mock-token-${account.id}-${Date.now()}`, user };
}

export function getMockActor(store: MockStore): MockStaff {
  const sessionUser = getStoredSession()?.user;
  if (sessionUser?.id) {
    const byId = store.staff.find((s) => s.id === sessionUser.id && s.active);
    if (byId) return byId;
  }
  if (sessionUser?.email) {
    const byEmail = store.staff.find(
      (s) => s.email.toLowerCase() === sessionUser.email.toLowerCase() && s.active
    );
    if (byEmail) return byEmail;
  }
  throw new ApiError('Bạn chưa đăng nhập', 401, 'UNAUTHORIZED');
}

export function requireMockRole(actor: MockStaff, allowed: BackendRole[]): void {
  if (!allowed.includes(actor.role)) {
    throw new ApiError('Bạn không có quyền thực hiện thao tác này', 403, 'FORBIDDEN');
  }
}

export function resolveMockApprover(
  store: MockStore,
  actor: MockStaff,
  approverPin: string | null | undefined
): number {
  if (actor.role !== 'COUNTER') return actor.id;
  const pin = approverPin?.trim();
  if (!pin) {
    throw new ApiError('Cần PIN của Quản lý ca để thực hiện thao tác này', 400, 'PIN_REQUIRED');
  }
  const approver = store.staff.find(
    (s) => s.active && (s.role === 'SHIFT_MANAGER' || s.role === 'OWNER') && s.pin === pin
  );
  if (!approver) {
    throw new ApiError('PIN không đúng', 400, 'INVALID_PIN');
  }
  return approver.id;
}
