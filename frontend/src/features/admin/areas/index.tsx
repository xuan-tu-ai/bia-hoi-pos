import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Modal } from '../../../components/shared/Modal.tsx';
import { adminApi } from '../../../services/admin.ts';
import type { Area } from '../../../types/index.ts';

type AreaTab = 'areas' | 'tables';

interface TableRow {
  id: number;
  code: string;
  areaId: number;
  areaName: string;
  sortOrder: number;
}

export function AreasPage({ onToast }: { onToast: (message: string) => void }) {
  const [tab, setTab] = useState<AreaTab>('areas');
  const [areas, setAreas] = useState<Area[]>([]);
  const [loading, setLoading] = useState(true);
  const [areaFilter, setAreaFilter] = useState('');
  const [query, setQuery] = useState('');

  const [editingArea, setEditingArea] = useState<Area | 'new' | null>(null);
  const [editingTable, setEditingTable] = useState<TableRow | 'new' | null>(null);

  const loadAreas = useCallback(async () => {
    setLoading(true);
    try {
      setAreas(await adminApi.listAreas(true));
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Không thể tải danh sách khu và bàn.');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void loadAreas();
  }, [loadAreas]);

  const allTables: TableRow[] = useMemo(
    () =>
      areas.flatMap((area) =>
        (area.tables ?? []).map((t) => ({
          id: t.id,
          code: t.code,
          areaId: area.id,
          areaName: area.name,
          sortOrder: t.sortOrder
        }))
      ),
    [areas]
  );

  const q = query.trim().toLocaleLowerCase('vi');
  const visibleAreas = useMemo(
    () => areas.filter((a) => a.name.toLocaleLowerCase('vi').includes(q)),
    [areas, q]
  );
  const visibleTables = useMemo(
    () =>
      allTables.filter(
        (t) =>
          (!areaFilter || t.areaId === Number(areaFilter)) &&
          `Bàn ${t.code} ${t.areaName}`.toLocaleLowerCase('vi').includes(q)
      ),
    [allTables, areaFilter, q]
  );

  const handleDeleteArea = async (area: Area) => {
    if (!window.confirm(`Xóa khu "${area.name}"?`)) return;
    try {
      await adminApi.deleteArea(area.id);
      onToast(`Đã xóa khu "${area.name}".`);
      await loadAreas();
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Không thể xóa khu.');
    }
  };

  const handleDeleteTable = async (table: TableRow) => {
    if (!window.confirm(`Xóa bàn "${table.code}" (${table.areaName})?`)) return;
    try {
      await adminApi.deleteTable(table.id);
      onToast(`Đã xóa bàn ${table.code}.`);
      await loadAreas();
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Không thể xóa bàn.');
    }
  };

  return (
    <main className="page-content feature-content">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Phân hệ Quản trị</span>
          <h1>Khu & bàn</h1>
          <p>FR-12 · Cấu hình khu vực và sơ đồ bàn</p>
        </div>
        <button
          className="button-primary"
          type="button"
          onClick={() => (tab === 'areas' ? setEditingArea('new') : setEditingTable('new'))}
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
            aria-selected={tab === 'areas'}
            className={tab === 'areas' ? 'is-active' : ''}
            onClick={() => setTab('areas')}
          >
            Khu vực ({areas.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'tables'}
            className={tab === 'tables' ? 'is-active' : ''}
            onClick={() => setTab('tables')}
          >
            Bàn ({allTables.length})
          </button>
        </div>

        <header className="panel-header">
          <div>
            <h2 className="panel-title">{tab === 'areas' ? 'Danh sách khu vực' : 'Danh sách bàn'}</h2>
            <div className="panel-subtitle">
              {loading
                ? 'Đang tải...'
                : `${tab === 'areas' ? visibleAreas.length : visibleTables.length} bản ghi`}
            </div>
          </div>
          <div className="table-tools">
            {tab === 'tables' && (
              <select
                className="filter-select"
                aria-label="Lọc theo khu"
                value={areaFilter}
                onChange={(e) => setAreaFilter(e.target.value)}
              >
                <option value="">Tất cả khu</option>
                {areas.map((a) => (
                  <option key={a.id} value={String(a.id)}>
                    {a.name}
                  </option>
                ))}
              </select>
            )}
            <label className="search-box">
              <i className="icon fa-solid fa-magnifying-glass" aria-hidden="true" />
              <span className="sr-only">Tìm kiếm</span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm kiếm..."
              />
            </label>
          </div>
        </header>

        {tab === 'areas' ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tên khu</th>
                  <th>Số bàn</th>
                  <th>Thứ tự</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visibleAreas.map((area) => (
                  <tr key={area.id}>
                    <td className="order-code">{area.name}</td>
                    <td>{area.tables?.length ?? 0}</td>
                    <td>{area.sortOrder}</td>
                    <td>
                      <div className="admin-actions">
                        <button
                          className="text-button"
                          type="button"
                          onClick={() => setEditingArea(area)}
                        >
                          Sửa
                        </button>
                        <button
                          className="text-button danger"
                          type="button"
                          onClick={() => {
                            void handleDeleteArea(area);
                          }}
                        >
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!loading && !visibleAreas.length && (
                  <tr>
                    <td className="empty-state" colSpan={4}>
                      Không có khu vực phù hợp.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Mã bàn</th>
                  <th>Khu vực</th>
                  <th>Thứ tự</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visibleTables.map((table) => (
                  <tr key={table.id}>
                    <td className="order-code">Bàn {table.code}</td>
                    <td>{table.areaName}</td>
                    <td>{table.sortOrder}</td>
                    <td>
                      <div className="admin-actions">
                        <button
                          className="text-button"
                          type="button"
                          onClick={() => setEditingTable(table)}
                        >
                          Sửa
                        </button>
                        <button
                          className="text-button danger"
                          type="button"
                          onClick={() => {
                            void handleDeleteTable(table);
                          }}
                        >
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!loading && !visibleTables.length && (
                  <tr>
                    <td className="empty-state" colSpan={4}>
                      Không có bàn phù hợp.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editingArea && (
        <AreaModal
          initial={editingArea === 'new' ? undefined : editingArea}
          onClose={() => setEditingArea(null)}
          onSubmit={async (values) => {
            try {
              if (editingArea === 'new') {
                await adminApi.createArea(values);
                onToast('Đã thêm khu vực.');
              } else {
                await adminApi.updateArea(editingArea.id, values);
                onToast('Đã cập nhật khu vực.');
              }
              setEditingArea(null);
              await loadAreas();
            } catch (error) {
              onToast(error instanceof Error ? error.message : 'Không thể lưu khu vực.');
            }
          }}
        />
      )}

      {editingTable && (
        <TableModal
          initial={editingTable === 'new' ? undefined : editingTable}
          areas={areas}
          onClose={() => setEditingTable(null)}
          onSubmit={async (values) => {
            try {
              if (editingTable === 'new') {
                await adminApi.createTable(values);
                onToast('Đã thêm bàn mới.');
              } else {
                await adminApi.updateTable(editingTable.id, values);
                onToast('Đã cập nhật bàn.');
              }
              setEditingTable(null);
              await loadAreas();
            } catch (error) {
              onToast(error instanceof Error ? error.message : 'Không thể lưu bàn.');
            }
          }}
        />
      )}
    </main>
  );
}

function AreaModal({
  initial,
  onClose,
  onSubmit
}: {
  initial?: Area;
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
    <Modal title={initial ? 'Cập nhật khu vực' : 'Thêm khu vực'} onClose={onClose}>
      <form onSubmit={(e) => { void handleSubmit(e); }}>
        <div className="modal-body feature-form">
          <label className="modal-field">
            <span>Tên khu vực</span>
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={50} />
          </label>
          <label className="modal-field">
            <span>Thứ tự</span>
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

function TableModal({
  initial,
  areas,
  onClose,
  onSubmit
}: {
  initial?: TableRow;
  areas: Area[];
  onClose: () => void;
  onSubmit: (values: { areaId: number; code: string; sortOrder: number }) => Promise<void>;
}) {
  const [code, setCode] = useState(initial?.code ?? '');
  const [areaId, setAreaId] = useState(String(initial?.areaId ?? areas[0]?.id ?? ''));
  const [sortOrder, setSortOrder] = useState(String(initial?.sortOrder ?? 0));
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmit({
        areaId: Number(areaId),
        code: code.trim(),
        sortOrder: Math.round(Number(sortOrder) || 0)
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={initial ? 'Cập nhật bàn' : 'Thêm bàn mới'} onClose={onClose}>
      <form onSubmit={(e) => { void handleSubmit(e); }}>
        <div className="modal-body feature-form">
          <label className="modal-field">
            <span>Mã bàn (số bàn)</span>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
              maxLength={10}
              placeholder="VD: 81, VIP1"
            />
          </label>
          <label className="modal-field">
            <span>Khu vực</span>
            <select value={areaId} onChange={(e) => setAreaId(e.target.value)} required>
              {areas.map((a) => (
                <option key={a.id} value={String(a.id)}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <label className="modal-field">
            <span>Thứ tự</span>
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
