import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Modal } from '../../../components/shared/Modal.tsx';
import { formatDate, formatMoney } from '../../../lib/format.ts';
import { adminApi } from '../../../services/admin.ts';
import type { AdminKegListResponse, KegStatus } from '../../../types/index.ts';

const statusLabels: Record<KegStatus, string> = {
  IN_STOCK: 'Trong kho',
  TAPPED: 'Đang dùng',
  EMPTY: 'Đã hết'
};

function todayYmd() {
  return new Date().toISOString().slice(0, 10);
}

export function KegsPage({ onToast }: { onToast: (message: string) => void }) {
  const [data, setData] = useState<AdminKegListResponse>({
    summary: { inStock: 0, tapped: 0, empty: 0 },
    items: []
  });
  const [statusFilter, setStatusFilter] = useState<KegStatus | ''>('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const loadKegs = useCallback(async () => {
    setLoading(true);
    try {
      setData(await adminApi.listKegs(statusFilter || undefined));
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Không thể tải kho keg.');
    } finally {
      setLoading(false);
    }
  }, [onToast, statusFilter]);

  useEffect(() => {
    void loadKegs();
  }, [loadKegs]);

  const visibleItems = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('vi');
    return data.items.filter((k) =>
      `${k.code} ${k.beerName} ${k.tap?.name ?? ''}`.toLocaleLowerCase('vi').includes(q)
    );
  }, [data.items, query]);

  return (
    <main className="page-content feature-content">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Phân hệ Quản trị</span>
          <h1>Nhập kho keg</h1>
          <p>FR-14 · Theo dõi keg trong kho, đang dùng và đã hết</p>
        </div>
        <button className="button-primary" type="button" onClick={() => setCreating(true)}>
          <i className="icon fa-solid fa-plus" aria-hidden="true" />
          Nhập keg
        </button>
      </div>

      <section className="report-metrics">
        <article className="metric-card">
          <div className="metric-top">Trong kho</div>
          <div className="metric-value">{data.summary.inStock}</div>
          <div className="metric-foot">Sẵn sàng thay lên vòi</div>
        </article>
        <article className="metric-card">
          <div className="metric-top">Đang dùng</div>
          <div className="metric-value">{data.summary.tapped}</div>
          <div className="metric-foot">Đang gắn trên vòi</div>
        </article>
        <article className="metric-card">
          <div className="metric-top">Đã hết</div>
          <div className="metric-value">{data.summary.empty}</div>
          <div className="metric-foot">Đã chốt hao hụt</div>
        </article>
        <article className="metric-card">
          <div className="metric-top">Tổng cộng</div>
          <div className="metric-value">
            {data.summary.inStock + data.summary.tapped + data.summary.empty}
          </div>
          <div className="metric-foot">Toàn bộ kho keg</div>
        </article>
      </section>

      <section className="panel feature-panel">
        <header className="panel-header">
          <div>
            <h2 className="panel-title">Danh sách keg</h2>
            <div className="panel-subtitle">
              {loading ? 'Đang tải...' : `${visibleItems.length} keg`}
            </div>
          </div>
          <div className="table-tools">
            <select
              className="filter-select"
              aria-label="Lọc trạng thái keg"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as KegStatus | '')}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="IN_STOCK">Trong kho</option>
              <option value="TAPPED">Đang dùng</option>
              <option value="EMPTY">Đã hết</option>
            </select>
            <label className="search-box">
              <i className="icon fa-solid fa-magnifying-glass" aria-hidden="true" />
              <span className="sr-only">Tìm kiếm</span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm mã keg, loại bia..."
              />
            </label>
          </div>
        </header>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mã keg</th>
                <th>Loại bia</th>
                <th>Dung tích</th>
                <th>Giá nhập</th>
                <th>Ngày nhập</th>
                <th>Vòi</th>
                <th>Đã bán</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {visibleItems.map((k) => (
                <tr key={k.id}>
                  <td className="order-code">{k.code}</td>
                  <td>{k.beerName}</td>
                  <td>{Math.round(k.capacityMl / 1000)} L</td>
                  <td>{formatMoney(k.cost)}</td>
                  <td>{formatDate(k.receivedAt)}</td>
                  <td>{k.tap?.name ?? '—'}</td>
                  <td>{k.soldMl != null ? `${(k.soldMl / 1000).toFixed(1)} L` : '—'}</td>
                  <td>
                    <span
                      className={`status-pill${
                        k.status === 'IN_STOCK' ? '' : k.status === 'TAPPED' ? ' pending' : ' danger'
                      }`}
                    >
                      {statusLabels[k.status]}
                    </span>
                  </td>
                </tr>
              ))}
              {!loading && !visibleItems.length && (
                <tr>
                  <td className="empty-state" colSpan={8}>
                    Không có keg phù hợp.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {creating && (
        <ReceiveKegsModal
          onClose={() => setCreating(false)}
          onSaved={async (count) => {
            onToast(`Đã nhập ${count} keg mới vào kho.`);
            setCreating(false);
            await loadKegs();
          }}
          onError={(msg) => onToast(msg)}
        />
      )}
    </main>
  );
}

function ReceiveKegsModal({
  onClose,
  onSaved,
  onError
}: {
  onClose: () => void;
  onSaved: (count: number) => Promise<void>;
  onError: (msg: string) => void;
}) {
  const [beerName, setBeerName] = useState('Bia hơi Hà Nội');
  const [capacityMl, setCapacityMl] = useState<30000 | 50000>(50000);
  const [cost, setCost] = useState('1500000');
  const [receivedAt, setReceivedAt] = useState(todayYmd);
  const [quantity, setQuantity] = useState('1');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const created = await adminApi.receiveKegs({
        beerName: beerName.trim(),
        capacityMl,
        cost: Math.max(0, Math.round(Number(cost) || 0)),
        receivedAt,
        quantity: Math.max(1, Math.min(50, Math.round(Number(quantity) || 1)))
      });
      await onSaved(created.length);
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Không thể nhập kho keg.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Nhập kho keg" onClose={onClose}>
      <form onSubmit={(e) => { void handleSubmit(e); }}>
        <div className="modal-body feature-form">
          <label className="modal-field">
            <span>Loại bia</span>
            <input
              value={beerName}
              onChange={(e) => setBeerName(e.target.value)}
              required
              maxLength={100}
            />
          </label>
          <label className="modal-field">
            <span>Dung tích</span>
            <select
              value={String(capacityMl)}
              onChange={(e) => setCapacityMl(Number(e.target.value) as 30000 | 50000)}
            >
              <option value="50000">50 L</option>
              <option value="30000">30 L</option>
            </select>
          </label>
          <label className="modal-field">
            <span>Giá nhập (₫ / keg)</span>
            <input
              type="number"
              min="0"
              step="10000"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              required
            />
          </label>
          <label className="modal-field">
            <span>Ngày nhập</span>
            <input
              type="date"
              value={receivedAt}
              onChange={(e) => setReceivedAt(e.target.value)}
              required
            />
          </label>
          <label className="modal-field">
            <span>Số lượng nhập (1–50)</span>
            <input
              type="number"
              min="1"
              max="50"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              required
            />
          </label>
        </div>
        <footer className="modal-footer">
          <button className="button-secondary" type="button" onClick={onClose}>
            Hủy
          </button>
          <button className="button-primary" type="submit" disabled={saving}>
            {saving ? 'Đang nhập...' : 'Nhập kho'}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
