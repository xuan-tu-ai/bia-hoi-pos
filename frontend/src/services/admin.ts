import { apiRequest } from './client.ts';
import type {
  AdminHappyHour,
  AdminKeg,
  AdminKegListResponse,
  AdminKitchenStation,
  AdminMenuGroup,
  AdminMenuItem,
  AdminStaff,
  Area,
  BackendRole,
  KegStatus
} from '../types/index.ts';

export const adminApi = {
  // Areas & Tables (FR-12)
  listAreas: (includeTables = true) =>
    apiRequest<Area[]>(`/areas${includeTables ? '?include=tables' : ''}`),
  createArea: (data: { name: string; sortOrder?: number }) =>
    apiRequest<Area>('/areas', { method: 'POST', body: JSON.stringify(data) }),
  updateArea: (id: number, data: { name?: string; sortOrder?: number }) =>
    apiRequest<Area>(`/areas/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteArea: (id: number) =>
    apiRequest<void>(`/areas/${id}`, { method: 'DELETE' }),
  createTable: (data: { areaId: number; code: string; sortOrder?: number }) =>
    apiRequest('/tables', { method: 'POST', body: JSON.stringify(data) }),
  updateTable: (id: number, data: { areaId?: number; code?: string; sortOrder?: number; active?: boolean }) =>
    apiRequest(`/tables/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteTable: (id: number) =>
    apiRequest<void>(`/tables/${id}`, { method: 'DELETE' }),

  // Menu Groups, Stations & Items (FR-11)
  listMenuGroups: () => apiRequest<AdminMenuGroup[]>('/menu-groups'),
  createMenuGroup: (data: { name: string; sortOrder?: number }) =>
    apiRequest<AdminMenuGroup>('/menu-groups', { method: 'POST', body: JSON.stringify(data) }),
  updateMenuGroup: (id: number, data: { name?: string; sortOrder?: number }) =>
    apiRequest<AdminMenuGroup>(`/menu-groups/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

  listKitchenStations: () => apiRequest<AdminKitchenStation[]>('/kitchen-stations'),
  createKitchenStation: (data: { name: string; sortOrder?: number }) =>
    apiRequest<AdminKitchenStation>('/kitchen-stations', { method: 'POST', body: JSON.stringify(data) }),
  updateKitchenStation: (id: number, data: { name?: string; sortOrder?: number }) =>
    apiRequest<AdminKitchenStation>(`/kitchen-stations/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

  listMenuItems: (params?: { groupId?: number; q?: string; includeInactive?: boolean }) => {
    const search = new URLSearchParams();
    if (params?.groupId) search.set('groupId', String(params.groupId));
    if (params?.q?.trim()) search.set('q', params.q.trim());
    if (params?.includeInactive) search.set('includeInactive', 'true');
    const qs = search.toString();
    return apiRequest<AdminMenuItem[]>(`/menu-items${qs ? `?${qs}` : ''}`);
  },
  createMenuItem: (data: {
    name: string;
    shortcut: string;
    groupId: number;
    price: number;
    unit: string;
    stationId: number;
    beerVolumeMl?: number | null;
    defaultTapId?: number | null;
    available?: boolean;
    active?: boolean;
    sortOrder?: number;
  }) => apiRequest<AdminMenuItem>('/menu-items', { method: 'POST', body: JSON.stringify(data) }),
  updateMenuItem: (
    id: number,
    data: Partial<{
      name: string;
      shortcut: string;
      groupId: number;
      price: number;
      unit: string;
      stationId: number;
      beerVolumeMl: number | null;
      defaultTapId: number | null;
      available: boolean;
      active: boolean;
      sortOrder: number;
    }>
  ) => apiRequest<AdminMenuItem>(`/menu-items/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

  // Staff (FR-13)
  listStaff: () => apiRequest<AdminStaff[]>('/staff'),
  createStaff: (data: {
    fullName: string;
    email: string;
    password: string;
    role: BackendRole;
    pin?: string | null;
    active?: boolean;
  }) => apiRequest<AdminStaff>('/staff', { method: 'POST', body: JSON.stringify(data) }),
  updateStaff: (
    id: number,
    data: Partial<{
      fullName: string;
      email: string;
      password: string;
      role: BackendRole;
      pin: string | null;
      active: boolean;
    }>
  ) => apiRequest<AdminStaff>(`/staff/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

  // Kegs (FR-14)
  listKegs: (status?: KegStatus) =>
    apiRequest<AdminKegListResponse>(`/kegs${status ? `?status=${status}` : ''}`),
  receiveKegs: (data: {
    beerName: string;
    capacityMl: 30000 | 50000;
    cost: number;
    receivedAt: string;
    quantity: number;
  }) => apiRequest<AdminKeg[]>('/kegs', { method: 'POST', body: JSON.stringify(data) }),

  // Happy Hours (FR-15)
  listHappyHours: () => apiRequest<AdminHappyHour[]>('/happy-hours'),
  createHappyHour: (data: {
    name: string;
    weekdays: number[];
    startTime: string;
    endTime: string;
    enabled?: boolean;
    prices: Array<{ menuItemId: number; price: number }>;
  }) => apiRequest<AdminHappyHour>('/happy-hours', { method: 'POST', body: JSON.stringify(data) }),
  updateHappyHour: (
    id: number,
    data: Partial<{
      name: string;
      weekdays: number[];
      startTime: string;
      endTime: string;
      enabled: boolean;
      prices: Array<{ menuItemId: number; price: number }>;
    }>
  ) => apiRequest<AdminHappyHour>(`/happy-hours/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteHappyHour: (id: number) =>
    apiRequest<void>(`/happy-hours/${id}`, { method: 'DELETE' })
};
