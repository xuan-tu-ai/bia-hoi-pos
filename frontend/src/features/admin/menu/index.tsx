import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Modal } from '../../../components/shared/Modal.tsx';
import { formatMoney } from '../../../lib/format.ts';
import { adminApi } from '../../../services/admin.ts';
import { counterApi } from '../../../services/counter.ts';
import type {
  AdminKitchenStation,
  AdminMenuGroup,
  AdminMenuItem,
  TapInfo
} from '../../../types/index.ts';

type MenuTab = 'items' | 'groups' | 'stations';

export function MenuPage({ onToast }: { onToast: (message: string) => void }) {
  const [tab, setTab] = useState<MenuTab>('items');
  const [items, setItems] = useState<AdminMenuItem[]>([]);
  const [groups, setGroups] = useState<AdminMenuGroup[]>([]);
  const [stations, setStations] = useState<AdminKitchenStation[]>([]);
  const [taps, setTaps] = useState<TapInfo[]>([]);
  const [loading, setLoading] = useState(true);

  const [groupFilter, setGroupFilter] = useState('');
  const [query, setQuery] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);

  const [editingItem, setEditingItem] = useState<AdminMenuItem | 'new' | null>(null);
  const [editingGroup, setEditingGroup] = useState<AdminMenuGroup | 'new' | null>(null);
  const [editingStation, setEditingStation] = useState<AdminKitchenStation | 'new' | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [nextItems, nextGroups, nextStations, nextTaps] = await Promise.all([
        adminApi.listMenuItems({
          groupId: groupFilter ? Number(groupFilter) : undefined,
          q: query,
          includeInactive
        }),
        adminApi.listMenuGroups(),
        adminApi.listKitchenStations(),
        counterApi.getTaps().then((r) => r.taps).catch(() => [])
      ]);
      setItems(nextItems);
      setGroups(nextGroups);
      setStations(nextStations);
      setTaps(nextTaps);
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Không thể tải dữ liệu thực đơn.');
    } finally {
      setLoading(false);
    }
  }, [groupFilter, includeInactive, onToast, query]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const toggleAvailable = async (item: AdminMenuItem) => {
    try {
      await adminApi.updateMenuItem(item.id, { available: !item.available });
      onToast(item.available ? `Đã đánh dấu "${item.name}" hết món.` : `Đã mở bán lại "${item.name}".`);
      await loadAll();
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Không thể đổi trạng thái món.');
    }
  };

  const visibleGroups = useMemo(
    () =>
      groups.filter((g) =>
        g.name.toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi'))
      ),
    [groups, query]
  );

  const visibleStations = useMemo(
    () =>
      stations.filter((s) =>
        s.name.toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi'))
      ),
    [query, stations]
  );

  return (
    <main className="page-content feature-content">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Phân hệ Quản trị</span>
          <h1>Thực đơn & khu chế biến</h1>
          <p>FR-11 · Quản lý món, nhóm món và khu chế biến</p>
        </div>
        <button
          className="button-primary"
          type="button"
          onClick={() => {
            if (tab === 'items') setEditingItem('new');
            else if (tab === 'groups') setEditingGroup('new');
            else setEditingStation('new');
          }}
        >
          <i className="icon fa-solid fa-plus" aria-hidden="true" />
          Thêm mới
        </button>
      </div>

      <section className="panel feature-panel">
        <div className="feature-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'items'}
            className={tab === 'items' ? 'is-active' : ''}
            onClick={() => setTab('items')}
          >
            Món ăn ({items.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'groups'}
            className={tab === 'groups' ? 'is-active' : ''}
            onClick={() => setTab('groups')}
          >
            Nhóm món ({groups.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'stations'}
            className={tab === 'stations' ? 'is-active' : ''}
            onClick={() => setTab('stations')}
          >
            Khu chế biến ({stations.length})
          </button>
        </div>

        <header className="panel-header">
          <div>
            <h2 className="panel-title">
              {tab === 'items' ? 'Danh sách món' : tab === 'groups' ? 'Nhóm món' : 'Khu chế biến'}
            </h2>
            <div className="panel-subtitle">
              {loading
                ? 'Đang tải...'
                : `${
                    tab === 'items'
                      ? items.length
                      : tab === 'groups'
                        ? visibleGroups.length
                        : visibleStations.length
                  } bản ghi`}
            </div>
          </div>
          <div className="table-tools">
            {tab === 'items' && (
              <>
                <label className="checkbox-chip">
                  <input
                    type="checkbox"
                    checked={includeInactive}
                    onChange={(e) => setIncludeInactive(e.target.checked)}
                  />
                  <span>Hiện món đã ẩn</span>
                </label>
                <select
                  className="filter-select"
                  aria-label="Lọc theo nhóm"
                  value={groupFilter}
                  onChange={(e) => setGroupFilter(e.target.value)}
                >
                  <option value="">Tất cả nhóm</option>
                  {groups.map((g) => (
                    <option key={g.id} value={String(g.id)}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </>
            )}
            <label className="search-box">
              <i className="icon fa-solid fa-magnifying-glass" aria-hidden="true" />
              <span className="sr-only">Tìm kiếm</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Tìm tên / mã tắt..."
              />
            </label>
          </div>
        </header>

        {tab === 'items' && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tên món</th>
                  <th>Mã tắt</th>
                  <th>Nhóm</th>
                  <th>Giá bán</th>
                  <th>Đơn vị</th>
                  <th>Khu chế biến</th>
                  <th>Bia hơi / Vòi</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="order-code">{item.name}</td>
                    <td>
                      <code>{item.shortcut}</code>
                    </td>
                    <td>{item.group.name}</td>
                    <td>{formatMoney(item.price)}</td>
                    <td>{item.unit}</td>
                    <td>{item.station.name}</td>
                    <td>
                      {item.beerVolumeMl
                        ? `${item.beerVolumeMl} ml (${item.defaultTap?.name ?? '—'})`
                        : '—'}
                    </td>
                    <td>
                      {!item.active ? (
                        <span className="status-pill danger">Đã ẩn</span>
                      ) : (
                        <button
                          type="button"
                          className={`status-pill${item.available ? '' : ' pending'}`}
                          onClick={() => {
                            void toggleAvailable(item);
                          }}
                          title="Bấm để đổi Còn món / Hết món"
                        >
                          {item.available ? 'Còn món' : 'Hết món'}
                        </button>
                      )}
                    </td>
                    <td>
                      <button
                        className="text-button"
                        type="button"
                        onClick={() => setEditingItem(item)}
                      >
                        Sửa
                      </button>
                    </td>
                  </tr>
                ))}
                {!loading && !items.length && (
                  <tr>
                    <td className="empty-state" colSpan={9}>
                      Không có món phù hợp.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'groups' && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tên nhóm</th>
                  <th>Thứ tự</th>
                  <th>Số món đang bán</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visibleGroups.map((g) => (
                  <tr key={g.id}>
                    <td className="order-code">{g.name}</td>
                    <td>{g.sortOrder}</td>
                    <td>{g.itemCount}</td>
                    <td>
                      <button
                        className="text-button"
                        type="button"
                        onClick={() => setEditingGroup(g)}
                      >
                        Sửa
                      </button>
                    </td>
                  </tr>
                ))}
                {!loading && !visibleGroups.length && (
                  <tr>
                    <td className="empty-state" colSpan={4}>
                      Không có nhóm món phù hợp.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'stations' && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tên khu chế biến</th>
                  <th>Thứ tự</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visibleStations.map((s) => (
                  <tr key={s.id}>
                    <td className="order-code">{s.name}</td>
                    <td>{s.sortOrder}</td>
                    <td>
                      <button
                        className="text-button"
                        type="button"
                        onClick={() => setEditingStation(s)}
                      >
                        Sửa
                      </button>
                    </td>
                  </tr>
                ))}
                {!loading && !visibleStations.length && (
                  <tr>
                    <td className="empty-state" colSpan={3}>
                      Không có khu chế biến phù hợp.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editingItem && (
        <MenuItemModal
          initial={editingItem === 'new' ? undefined : editingItem}
          groups={groups}
          stations={stations}
          taps={taps}
          onClose={() => setEditingItem(null)}
          onSaved={async (msg) => {
            onToast(msg);
            setEditingItem(null);
            await loadAll();
          }}
          onError={(msg) => onToast(msg)}
        />
      )}

      {editingGroup && (
        <NameOrderModal
          title={editingGroup === 'new' ? 'Thêm nhóm món' : 'Cập nhật nhóm món'}
          label="Tên nhóm món"
          initial={editingGroup === 'new' ? undefined : editingGroup}
          onClose={() => setEditingGroup(null)}
          onSubmit={async (values) => {
            try {
              if (editingGroup === 'new') {
                await adminApi.createMenuGroup(values);
                onToast('Đã thêm nhóm món.');
              } else {
                await adminApi.updateMenuGroup(editingGroup.id, values);
                onToast('Đã cập nhật nhóm món.');
              }
              setEditingGroup(null);
              await loadAll();
            } catch (error) {
              onToast(error instanceof Error ? error.message : 'Không thể lưu nhóm món.');
            }
          }}
        />
      )}

      {editingStation && (
        <NameOrderModal
          title={editingStation === 'new' ? 'Thêm khu chế biến' : 'Cập nhật khu chế biến'}
          label="Tên khu chế biến"
          initial={editingStation === 'new' ? undefined : editingStation}
          onClose={() => setEditingStation(null)}
          onSubmit={async (values) => {
            try {
              if (editingStation === 'new') {
                await adminApi.createKitchenStation(values);
                onToast('Đã thêm khu chế biến.');
              } else {
                await adminApi.updateKitchenStation(editingStation.id, values);
                onToast('Đã cập nhật khu chế biến.');
              }
              setEditingStation(null);
              await loadAll();
            } catch (error) {
              onToast(error instanceof Error ? error.message : 'Không thể lưu khu chế biến.');
            }
          }}
        />
      )}
    </main>
  );
}

function MenuItemModal({
  initial,
  groups,
  stations,
  taps,
  onClose,
  onSaved,
  onError
}: {
  initial?: AdminMenuItem;
  groups: AdminMenuGroup[];
  stations: AdminKitchenStation[];
  taps: TapInfo[];
  onClose: () => void;
  onSaved: (msg: string) => Promise<void>;
  onError: (msg: string) => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [shortcut, setShortcut] = useState(initial?.shortcut ?? '');
  const [groupId, setGroupId] = useState(String(initial?.groupId ?? groups[0]?.id ?? ''));
  const [price, setPrice] = useState(String(initial?.price ?? 0));
  const [unit, setUnit] = useState(initial?.unit ?? 'đĩa');
  const [stationId, setStationId] = useState(String(initial?.stationId ?? stations[0]?.id ?? ''));
  const [sortOrder, setSortOrder] = useState(String(initial?.sortOrder ?? 0));
  const [isDraftBeer, setIsDraftBeer] = useState(Boolean(initial?.beerVolumeMl));
  const [beerVolumeMl, setBeerVolumeMl] = useState(String(initial?.beerVolumeMl ?? 500));
  const [defaultTapId, setDefaultTapId] = useState(
    String(initial?.defaultTapId ?? taps[0]?.id ?? '')
  );
  const [available, setAvailable] = useState(initial?.available ?? true);
  const [active, setActive] = useState(initial?.active ?? true);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanShortcut = shortcut.trim().toLowerCase();
    if (!/^[a-z0-9]+$/.test(cleanShortcut)) {
      onError('Mã tắt chỉ gồm chữ thường không dấu và số.');
      return;
    }
    if (isDraftBeer && (!defaultTapId || Number(beerVolumeMl) <= 0)) {
      onError('Món bia hơi phải nhập thể tích (ml) và chọn vòi mặc định.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        shortcut: cleanShortcut,
        groupId: Number(groupId),
        price: Math.max(0, Math.round(Number(price) || 0)),
        unit: unit.trim(),
        stationId: Number(stationId),
        sortOrder: Math.round(Number(sortOrder) || 0),
        beerVolumeMl: isDraftBeer ? Math.round(Number(beerVolumeMl)) : null,
        defaultTapId: isDraftBeer ? Number(defaultTapId) : null,
        available,
        active
      };
      if (initial) {
        await adminApi.updateMenuItem(initial.id, payload);
        await onSaved('Đã cập nhật món ăn.');
      } else {
        await adminApi.createMenuItem(payload);
        await onSaved('Đã thêm món ăn mới.');
      }
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Không thể lưu món ăn.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={initial ? 'Cập nhật món' : 'Thêm món mới'} onClose={onClose}>
      <form onSubmit={(e) => { void handleSubmit(e); }}>
        <div className="modal-body feature-form">
          <label className="modal-field">
            <span>Tên món</span>
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} />
          </label>
          <label className="modal-field">
            <span>Mã tắt (chữ thường không dấu & số)</span>
            <input
              value={shortcut}
              onChange={(e) => setShortcut(e.target.value)}
              required
              maxLength={20}
              placeholder="vd: ngo, b, khoai"
            />
          </label>
          <label className="modal-field">
            <span>Nhóm món</span>
            <select value={groupId} onChange={(e) => setGroupId(e.target.value)} required>
              {groups.map((g) => (
                <option key={g.id} value={String(g.id)}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <div className="bill-discount">
            <label className="modal-field">
              <span>Giá bán (₫)</span>
              <input
                type="number"
                min="0"
                step="1000"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
              />
            </label>
            <label className="modal-field">
              <span>Đơn vị</span>
              <input value={unit} onChange={(e) => setUnit(e.target.value)} required maxLength={20} />
            </label>
          </div>
          <label className="modal-field">
            <span>Khu chế biến</span>
            <select value={stationId} onChange={(e) => setStationId(e.target.value)} required>
              {stations.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="modal-field">
            <span>Thứ tự hiển thị</span>
            <input
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
            />
          </label>
          <label className="checkbox-chip">
            <input
              type="checkbox"
              checked={isDraftBeer}
              onChange={(e) => setIsDraftBeer(e.target.checked)}
            />
            <span>Là món bia hơi (trừ thể tích theo vòi)</span>
          </label>
          {isDraftBeer && (
            <>
              <label className="modal-field">
                <span>Thể tích (ml)</span>
                <input
                  type="number"
                  min="1"
                  value={beerVolumeMl}
                  onChange={(e) => setBeerVolumeMl(e.target.value)}
                  required
                />
              </label>
              <label className="modal-field">
                <span>Vòi mặc định</span>
                <select
                  value={defaultTapId}
                  onChange={(e) => setDefaultTapId(e.target.value)}
                  required
                >
                  {taps.map((t) => (
                    <option key={t.id} value={String(t.id)}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          <div className="checkbox-row">
            <label className="checkbox-chip">
              <input
                type="checkbox"
                checked={available}
                onChange={(e) => setAvailable(e.target.checked)}
              />
              <span>Còn món</span>
            </label>
            <label className="checkbox-chip">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
              <span>Đang bán (bỏ tick để ẩn)</span>
            </label>
          </div>
        </div>
        <footer className="modal-footer">
          <button className="button-secondary" type="button" onClick={onClose}>
            Hủy
          </button>
          <button className="button-primary" type="submit" disabled={saving}>
            {saving ? 'Đang lưu...' : 'Lưu'}
          </button>
        </footer>
      </form>
    </Modal>
  );
}

function NameOrderModal({
  title,
  label,
  initial,
  onClose,
  onSubmit
}: {
  title: string;
  label: string;
  initial?: { name: string; sortOrder: number };
  onClose: () => void;
  onSubmit: (values: { name: string; sortOrder: number }) => Promise<void>;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [sortOrder, setSortOrder] = useState(String(initial?.sortOrder ?? 0));
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmit({ name: name.trim(), sortOrder: Math.round(Number(sortOrder) || 0) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={(e) => { void handleSubmit(e); }}>
        <div className="modal-body feature-form">
          <label className="modal-field">
            <span>{label}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={50} />
          </label>
          <label className="modal-field">
            <span>Thứ tự sắp xếp</span>
            <input
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
            />
          </label>
        </div>
        <footer className="modal-footer">
          <button className="button-secondary" type="button" onClick={onClose}>
            Hủy
          </button>
          <button className="button-primary" type="submit" disabled={saving}>
            {saving ? 'Đang lưu...' : 'Lưu'}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
