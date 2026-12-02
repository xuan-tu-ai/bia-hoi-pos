import { ApiError } from '../services/client.ts';
import { getMockActor, requireMockRole } from './auth.ts';
import { getMockStore, isHappyHourActive, saveMockStore, vnDayRange, type MockStore } from './store.ts';
import { soldMlForKeg } from './tabs.ts';
import type { BackendRole, KegStatus } from '../types/index.ts';

function presentMenuItem(store: MockStore, itemId: number) {
  const item = store.menuItems.find((m) => m.id === itemId)!;
  const group = store.menuGroups.find((g) => g.id === item.groupId)!;
  const station = store.stations.find((s) => s.id === item.stationId)!;
  const tap = item.defaultTapId ? store.taps.find((t) => t.id === item.defaultTapId) ?? null : null;
  return {
    ...item,
    group: { id: group.id, name: group.name },
    station: { id: station.id, name: station.name },
    defaultTap: tap ? { id: tap.id, name: tap.name } : null
  };
}

function presentStaff(s: MockStore['staff'][number]) {
  return {
    id: s.id,
    fullName: s.fullName,
    email: s.email,
    role: s.role,
    active: s.active,
    hasPin: Boolean(s.pin),
    createdAt: s.createdAt
  };
}

function presentHappyHour(store: MockStore, hhId: number) {
  const h = store.happyHours.find((x) => x.id === hhId)!;
  const itemsById = new Map(store.menuItems.map((m) => [m.id, m]));
  return {
    id: h.id,
    name: h.name,
    weekdays: h.weekdays,
    startTime: h.startTime,
    endTime: h.endTime,
    enabled: h.enabled,
    activeNow: isHappyHourActive(h),
    prices: h.prices.map((p) => {
      const m = itemsById.get(p.menuItemId);
      return {
        menuItemId: p.menuItemId,
        name: m?.name ?? `Món #${p.menuItemId}`,
        regularPrice: m?.price ?? p.price,
        price: p.price
      };
    })
  };
}

export const mockAdminHandler = {
  // Areas & Tables (FR-12)
  createArea(body: Record<string, unknown>) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    const area = {
      id: store.nextId++,
      name: String(body.name || '').trim(),
      sortOrder: Number(body.sortOrder ?? 0),
      active: true
    };
    store.areas.push(area);
    saveMockStore(store);
    return area;
  },

  updateArea(id: number, body: Record<string, unknown>) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    const area = store.areas.find((a) => a.id === id);
    if (!area) throw new ApiError('Không tìm thấy khu', 404, 'NOT_FOUND');
    if (body.name !== undefined) area.name = String(body.name).trim();
    if (body.sortOrder !== undefined) area.sortOrder = Number(body.sortOrder);
    saveMockStore(store);
    return area;
  },

  deleteArea(id: number) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    const area = store.areas.find((a) => a.id === id && a.active);
    if (!area) throw new ApiError('Không tìm thấy khu', 404, 'NOT_FOUND');
    const tablesInArea = store.tables.filter((t) => t.areaId === id);
    if (tablesInArea.some((t) => t.active)) {
      throw new ApiError('Không xóa được khu còn bàn', 409, 'AREA_NOT_EMPTY');
    }
    if (tablesInArea.length > 0) area.active = false;
    else store.areas = store.areas.filter((a) => a.id !== id);
    saveMockStore(store);
  },

  createTable(body: Record<string, unknown>) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    const code = String(body.code || '').trim();
    if (store.tables.some((t) => t.code === code)) {
      throw new ApiError(`Bàn "${code}" đã tồn tại`, 409, 'DUPLICATE_TABLE_CODE');
    }
    const areaId = Number(body.areaId);
    if (!store.areas.some((a) => a.id === areaId && a.active)) {
      throw new ApiError('Không tìm thấy khu', 404, 'NOT_FOUND');
    }
    const table = {
      id: store.nextId++,
      areaId,
      code,
      sortOrder: Number(body.sortOrder ?? 0),
      active: true
    };
    store.tables.push(table);
    saveMockStore(store);
    return table;
  },

  updateTable(id: number, body: Record<string, unknown>) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    const table = store.tables.find((t) => t.id === id);
    if (!table) throw new ApiError('Không tìm thấy bàn', 404, 'NOT_FOUND');
    if (body.code !== undefined) {
      const code = String(body.code).trim();
      if (store.tables.some((t) => t.code === code && t.id !== id)) {
        throw new ApiError(`Bàn "${code}" đã tồn tại`, 409, 'DUPLICATE_TABLE_CODE');
      }
      table.code = code;
    }
    if (body.areaId !== undefined) table.areaId = Number(body.areaId);
    if (body.sortOrder !== undefined) table.sortOrder = Number(body.sortOrder);
    if (body.active === false && store.tabs.some((tab) => tab.tableId === id && tab.status === 'OPEN')) {
      throw new ApiError('Bàn đang có khách, không thể ẩn', 409, 'TABLE_NOT_EMPTY');
    }
    if (body.active !== undefined) table.active = Boolean(body.active);
    saveMockStore(store);
    return table;
  },

  deleteTable(id: number) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    const table = store.tables.find((t) => t.id === id && t.active);
    if (!table) throw new ApiError('Không tìm thấy bàn', 404, 'NOT_FOUND');
    if (store.tabs.some((tab) => tab.tableId === id && tab.status === 'OPEN')) {
      throw new ApiError('Bàn đang có khách, không thể xóa', 409, 'TABLE_NOT_EMPTY');
    }
    if (store.tabs.some((tab) => tab.tableId === id)) {
      table.active = false;
      table.code = `${table.code}#${table.id}`;
    } else {
      store.tables = store.tables.filter((t) => t.id !== id);
    }
    saveMockStore(store);
  },

  // Menu Groups, Stations & Items (FR-11)
  listMenuGroups() {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    return [...store.menuGroups]
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
      .map((g) => ({
        ...g,
        itemCount: store.menuItems.filter((m) => m.groupId === g.id && m.active).length
      }));
  },

  createMenuGroup(body: Record<string, unknown>) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    const group = { id: store.nextId++, name: String(body.name || '').trim(), sortOrder: Number(body.sortOrder ?? 0) };
    store.menuGroups.push(group);
    saveMockStore(store);
    return group;
  },

  updateMenuGroup(id: number, body: Record<string, unknown>) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    const group = store.menuGroups.find((g) => g.id === id);
    if (!group) throw new ApiError('Không tìm thấy nhóm món', 404, 'NOT_FOUND');
    if (body.name !== undefined) group.name = String(body.name).trim();
    if (body.sortOrder !== undefined) group.sortOrder = Number(body.sortOrder);
    saveMockStore(store);
    return group;
  },

  listStations() {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    return [...store.stations].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  },

  createStation(body: Record<string, unknown>) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    const st = { id: store.nextId++, name: String(body.name || '').trim(), sortOrder: Number(body.sortOrder ?? 0) };
    store.stations.push(st);
    saveMockStore(store);
    return st;
  },

  updateStation(id: number, body: Record<string, unknown>) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    const st = store.stations.find((s) => s.id === id);
    if (!st) throw new ApiError('Không tìm thấy khu chế biến', 404, 'NOT_FOUND');
    if (body.name !== undefined) st.name = String(body.name).trim();
    if (body.sortOrder !== undefined) st.sortOrder = Number(body.sortOrder);
    saveMockStore(store);
    return st;
  },

  listMenuItems(queryString: string) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    const params = new URLSearchParams(queryString);
    const groupId = params.get('groupId') ? Number(params.get('groupId')) : undefined;
    const q = (params.get('q') ?? '').trim().toLowerCase();
    const includeInactive = params.get('includeInactive') === 'true';

    const groupOrder = new Map(store.menuGroups.map((g) => [g.id, g.sortOrder]));
    return store.menuItems
      .filter((m) => {
        if (!includeInactive && !m.active) return false;
        if (groupId && m.groupId !== groupId) return false;
        if (q && !m.name.toLowerCase().includes(q) && !m.shortcut.startsWith(q)) return false;
        return true;
      })
      .sort((a, b) => (groupOrder.get(a.groupId) ?? 0) - (groupOrder.get(b.groupId) ?? 0) || a.sortOrder - b.sortOrder || a.id - b.id)
      .map((m) => presentMenuItem(store, m.id));
  },

  createMenuItem(body: Record<string, unknown>) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    const shortcut = String(body.shortcut || '').trim().toLowerCase();
    if (store.menuItems.some((m) => m.shortcut === shortcut)) {
      throw new ApiError('Mã tắt đã tồn tại', 409, 'DUPLICATE_SHORTCUT');
    }
    const beerVolumeMl = body.beerVolumeMl != null ? Number(body.beerVolumeMl) : null;
    const defaultTapId = beerVolumeMl && body.defaultTapId != null ? Number(body.defaultTapId) : null;
    if (beerVolumeMl && !defaultTapId) {
      throw new ApiError('Món bia hơi phải chọn vòi mặc định', 400, 'VALIDATION_ERROR');
    }
    const item = {
      id: store.nextId++,
      groupId: Number(body.groupId),
      name: String(body.name || '').trim(),
      shortcut,
      price: Math.max(0, Math.round(Number(body.price || 0))),
      unit: String(body.unit || 'đĩa').trim(),
      stationId: Number(body.stationId),
      beerVolumeMl,
      defaultTapId,
      available: body.available !== undefined ? Boolean(body.available) : true,
      active: body.active !== undefined ? Boolean(body.active) : true,
      sortOrder: Number(body.sortOrder ?? 0)
    };
    store.menuItems.push(item);
    saveMockStore(store);
    return presentMenuItem(store, item.id);
  },

  updateMenuItem(id: number, body: Record<string, unknown>) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    const item = store.menuItems.find((m) => m.id === id);
    if (!item) throw new ApiError('Không tìm thấy món', 404, 'NOT_FOUND');
    if (body.shortcut !== undefined) {
      const shortcut = String(body.shortcut).trim().toLowerCase();
      if (store.menuItems.some((m) => m.shortcut === shortcut && m.id !== id)) {
        throw new ApiError('Mã tắt đã tồn tại', 409, 'DUPLICATE_SHORTCUT');
      }
      item.shortcut = shortcut;
    }
    if (body.name !== undefined) item.name = String(body.name).trim();
    if (body.groupId !== undefined) item.groupId = Number(body.groupId);
    if (body.price !== undefined) item.price = Math.max(0, Math.round(Number(body.price)));
    if (body.unit !== undefined) item.unit = String(body.unit).trim();
    if (body.stationId !== undefined) item.stationId = Number(body.stationId);
    if (body.available !== undefined) item.available = Boolean(body.available);
    if (body.active !== undefined) item.active = Boolean(body.active);
    if (body.sortOrder !== undefined) item.sortOrder = Number(body.sortOrder);

    const nextBeer = body.beerVolumeMl !== undefined ? (body.beerVolumeMl != null ? Number(body.beerVolumeMl) : null) : item.beerVolumeMl;
    const nextTap = body.defaultTapId !== undefined ? (body.defaultTapId != null ? Number(body.defaultTapId) : null) : item.defaultTapId;
    if (nextBeer && !nextTap) {
      throw new ApiError('Món bia hơi phải chọn vòi mặc định', 400, 'VALIDATION_ERROR');
    }
    item.beerVolumeMl = nextBeer;
    item.defaultTapId = nextBeer ? nextTap : null;
    saveMockStore(store);
    return presentMenuItem(store, item.id);
  },

  // Staff (FR-13)
  listStaff() {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    return [...store.staff]
      .sort((a, b) => Number(b.active) - Number(a.active) || a.id - b.id)
      .map(presentStaff);
  },

  createStaff(body: Record<string, unknown>) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    const email = String(body.email || '').trim().toLowerCase();
    if (store.staff.some((s) => s.email.toLowerCase() === email)) {
      throw new ApiError('Email đã được dùng cho tài khoản khác', 409, 'DUPLICATE_EMAIL');
    }
    const role = (body.role as BackendRole) || 'COUNTER';
    const created = {
      id: store.nextId++,
      fullName: String(body.fullName || '').trim(),
      email,
      password: String(body.password || '123456'),
      role,
      pin: role !== 'COUNTER' && body.pin ? String(body.pin) : null,
      active: body.active !== undefined ? Boolean(body.active) : true,
      createdAt: new Date().toISOString()
    };
    store.staff.push(created);
    saveMockStore(store);
    return presentStaff(created);
  },

  updateStaff(id: number, body: Record<string, unknown>) {
    const store = getMockStore();
    const actor = getMockActor(store);
    requireMockRole(actor, ['OWNER']);
    const target = store.staff.find((s) => s.id === id);
    if (!target) throw new ApiError('Không tìm thấy nhân viên', 404, 'NOT_FOUND');

    if (body.email !== undefined) {
      const email = String(body.email).trim().toLowerCase();
      if (store.staff.some((s) => s.email.toLowerCase() === email && s.id !== id)) {
        throw new ApiError('Email đã được dùng cho tài khoản khác', 409, 'DUPLICATE_EMAIL');
      }
      target.email = email;
    }
    if (id === actor.id && body.active === false) {
      throw new ApiError('Không thể tự khóa tài khoản của mình', 400, 'CANNOT_LOCK_SELF');
    }
    const nextRole = (body.role as BackendRole | undefined) ?? target.role;
    const nextActive = body.active !== undefined ? Boolean(body.active) : target.active;
    const losesOwner = target.role === 'OWNER' && target.active && (nextRole !== 'OWNER' || !nextActive);
    if (losesOwner && store.staff.filter((s) => s.role === 'OWNER' && s.active).length <= 1) {
      throw new ApiError('Không thể hạ quyền hoặc khóa chủ quán cuối cùng', 409, 'LAST_OWNER');
    }

    if (body.fullName !== undefined) target.fullName = String(body.fullName).trim();
    target.role = nextRole;
    target.active = nextActive;
    if (body.password) target.password = String(body.password);
    if (nextRole === 'COUNTER') target.pin = null;
    else if (body.pin === null) target.pin = null;
    else if (body.pin) target.pin = String(body.pin);

    saveMockStore(store);
    return presentStaff(target);
  },

  // Kegs (FR-14)
  listKegs(queryString: string) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['SHIFT_MANAGER', 'OWNER']);
    const status = new URLSearchParams(queryString).get('status') as KegStatus | null;
    const tapMap = new Map(store.taps.map((t) => [t.id, { id: t.id, name: t.name }]));

    const summary = {
      inStock: store.kegs.filter((k) => k.status === 'IN_STOCK').length,
      tapped: store.kegs.filter((k) => k.status === 'TAPPED').length,
      empty: store.kegs.filter((k) => k.status === 'EMPTY').length
    };
    const items = store.kegs
      .filter((k) => !status || k.status === status)
      .sort((a, b) => b.id - a.id)
      .map((k) => ({
        id: k.id,
        code: k.code,
        beerName: k.beerName,
        capacityMl: k.capacityMl,
        cost: k.cost,
        receivedAt: k.receivedAt,
        status: k.status,
        tap: k.status === 'TAPPED' && k.tapId ? tapMap.get(k.tapId) ?? null : null,
        tappedAt: k.tappedAt,
        emptiedAt: k.emptiedAt,
        soldMl: k.status === 'TAPPED' ? soldMlForKeg(store, k.id) : k.soldMl
      }));

    return { summary, items };
  },

  receiveKegs(body: Record<string, unknown>) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['SHIFT_MANAGER', 'OWNER']);
    const maxNo = store.kegs.reduce((max, k) => {
      const m = k.code.match(/^KEG-(\d+)$/);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 0);
    let next = maxNo + 1;
    const qty = Math.max(1, Math.min(50, Number(body.quantity || 1)));
    const receivedAt = vnDayRange(String(body.receivedAt)).start.toISOString();
    const created = [];

    for (let i = 0; i < qty; i++) {
      const keg = {
        id: store.nextId++,
        code: `KEG-${String(next++).padStart(4, '0')}`,
        beerName: String(body.beerName || '').trim(),
        capacityMl: Number(body.capacityMl),
        cost: Math.max(0, Math.round(Number(body.cost || 0))),
        receivedAt,
        status: 'IN_STOCK' as const,
        tapId: null,
        tappedAt: null,
        emptiedAt: null,
        soldMl: null
      };
      store.kegs.push(keg);
      created.push(keg);
    }
    saveMockStore(store);
    return created;
  },

  // Happy Hours (FR-15)
  listHappyHours() {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    return [...store.happyHours].sort((a, b) => a.id - b.id).map((h) => presentHappyHour(store, h.id));
  },

  createHappyHour(body: Record<string, unknown>) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    const hh = {
      id: store.nextId++,
      name: String(body.name || '').trim(),
      weekdays: (body.weekdays as number[]) ?? [1, 2, 3, 4, 5],
      startTime: String(body.startTime || '16:00'),
      endTime: String(body.endTime || '18:00'),
      enabled: body.enabled !== undefined ? Boolean(body.enabled) : true,
      prices: (body.prices as Array<{ menuItemId: number; price: number }>) ?? []
    };
    store.happyHours.push(hh);
    saveMockStore(store);
    return presentHappyHour(store, hh.id);
  },

  updateHappyHour(id: number, body: Record<string, unknown>) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    const hh = store.happyHours.find((h) => h.id === id);
    if (!hh) throw new ApiError('Không tìm thấy khung giờ vàng', 404, 'NOT_FOUND');
    if (body.name !== undefined) hh.name = String(body.name).trim();
    if (body.weekdays !== undefined) hh.weekdays = body.weekdays as number[];
    if (body.startTime !== undefined) hh.startTime = String(body.startTime);
    if (body.endTime !== undefined) hh.endTime = String(body.endTime);
    if (body.enabled !== undefined) hh.enabled = Boolean(body.enabled);
    if (body.prices !== undefined) hh.prices = body.prices as Array<{ menuItemId: number; price: number }>;
    saveMockStore(store);
    return presentHappyHour(store, hh.id);
  },

  deleteHappyHour(id: number) {
    const store = getMockStore();
    requireMockRole(getMockActor(store), ['OWNER']);
    if (!store.happyHours.some((h) => h.id === id)) {
      throw new ApiError('Không tìm thấy khung giờ vàng', 404, 'NOT_FOUND');
    }
    store.happyHours = store.happyHours.filter((h) => h.id !== id);
    saveMockStore(store);
  }
};
