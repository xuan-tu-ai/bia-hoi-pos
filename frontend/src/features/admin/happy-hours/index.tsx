import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Modal } from '../../../components/shared/Modal.tsx';
import { formatMoney } from '../../../lib/format.ts';
import { adminApi } from '../../../services/admin.ts';
import type { AdminHappyHour, AdminMenuItem } from '../../../types/index.ts';

const WEEKDAYS = [
  { value: 1, label: 'T2' },
  { value: 2, label: 'T3' },
  { value: 3, label: 'T4' },
  { value: 4, label: 'T5' },
  { value: 5, label: 'T6' },
  { value: 6, label: 'T7' },
  { value: 7, label: 'CN' }
] as const;

const dayMap: Record<number, string> = Object.fromEntries(WEEKDAYS.map((d) => [d.value, d.label]));

export function HappyHoursPage({ onToast }: { onToast: (message: string) => void }) {
  const [rows, setRows] = useState<AdminHappyHour[]>([]);
  const [menuItems, setMenuItems] = useState<AdminMenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<AdminHappyHour | 'new' | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [hh, items] = await Promise.all([
        adminApi.listHappyHours(),
        adminApi.listMenuItems()
      ]);
      setRows(hh);
      setMenuItems(items);
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Không thể tải danh sách giờ vàng.');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleDelete = async (row: AdminHappyHour) => {
    if (!window.confirm(`Xóa khung giờ vàng "${row.name}"?`)) return;
    try {
      await adminApi.deleteHappyHour(row.id);
      onToast('Đã xóa khung giờ vàng.');
      await loadAll();
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Không thể xóa khung giờ vàng.');
    }
  };

  return (
    <main className="page-content feature-content">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Phân hệ Quản trị</span>
          <h1>Giá giờ vàng</h1>
          <p>FR-15 · Thiết lập khung giờ và giá ưu đãi theo món</p>
        </div>
        <button className="button-primary" type="button" onClick={() => setEditing('new')}>
          <i className="icon fa-solid fa-plus" aria-hidden="true" />
          Thêm khung giờ
        </button>
      </div>

      <section className="panel feature-panel">
        <header className="panel-header">
          <div>
            <h2 className="panel-title">Khung giờ vàng</h2>
            <div className="panel-subtitle">
              {loading ? 'Đang tải...' : `${rows.length} chương trình`}
            </div>
          </div>
        </header>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tên chương trình</th>
                <th>Ngày áp dụng</th>
                <th>Khung giờ</th>
                <th>Món & giá ưu đãi</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="order-code">{row.name}</td>
                  <td>{row.weekdays.map((d) => dayMap[d] ?? d).join(', ')}</td>
                  <td>
                    {row.startTime} – {row.endTime}
                  </td>
                  <td>
                    {row.prices.length
                      ? row.prices
                          .map(
                            (p) =>
                              `${p.name}: ${formatMoney(p.price)} (gốc ${formatMoney(p.regularPrice)})`
                          )
                          .join(' · ')
                      : '—'}
                  </td>
                  <td>
                    <span className={`status-pill${row.enabled ? '' : ' pending'}`}>
                      {row.activeNow ? 'Đang hiệu lực' : row.enabled ? 'Đang bật' : 'Đã tắt'}
                    </span>
                  </td>
                  <td>
                    <div className="admin-actions">
                      <button
                        className="text-button"
                        type="button"
                        onClick={() => setEditing(row)}
                      >
                        Sửa
                      </button>
                      <button
                        className="text-button danger"
                        type="button"
                        onClick={() => {
                          void handleDelete(row);
                        }}
                      >
                        Xóa
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && !rows.length && (
                <tr>
                  <td className="empty-state" colSpan={6}>
                    Chưa có khung giờ vàng nào.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {editing && (
        <HappyHourModal
          initial={editing === 'new' ? undefined : editing}
          menuItems={menuItems}
          onClose={() => setEditing(null)}
          onSaved={async (msg) => {
            onToast(msg);
            setEditing(null);
            await loadAll();
          }}
          onError={(msg) => onToast(msg)}
        />
      )}
    </main>
  );
}

function HappyHourModal({
  initial,
  menuItems,
  onClose,
  onSaved,
  onError
}: {
  initial?: AdminHappyHour;
  menuItems: AdminMenuItem[];
  onClose: () => void;
  onSaved: (msg: string) => Promise<void>;
  onError: (msg: string) => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [weekdays, setWeekdays] = useState<number[]>(initial?.weekdays ?? [1, 2, 3, 4, 5]);
  const [startTime, setStartTime] = useState(initial?.startTime ?? '16:00');
  const [endTime, setEndTime] = useState(initial?.endTime ?? '18:00');
  const [enabled, setEnabled] = useState(initial?.enabled ?? true);
  const [prices, setPrices] = useState<Array<{ menuItemId: number; price: string }>>(() =>
    initial?.prices.length
      ? initial.prices.map((p) => ({ menuItemId: p.menuItemId, price: String(p.price) }))
      : menuItems[0]
        ? [{ menuItemId: menuItems[0].id, price: String(Math.max(0, menuItems[0].price - 3000)) }]
        : []
  );
  const [saving, setSaving] = useState(false);

  const toggleDay = (day: number) => {
    setWeekdays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b)
    );
  };

  const addPriceRow = () => {
    const used = new Set(prices.map((p) => p.menuItemId));
    const nextItem = menuItems.find((m) => !used.has(m.id));
    if (!nextItem) {
      onError('Tất cả món đã được thêm vào khung giờ.');
      return;
    }
    setPrices((prev) => [...prev, { menuItemId: nextItem.id, price: String(nextItem.price) }]);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!weekdays.length) {
      onError('Chọn ít nhất một thứ trong tuần.');
      return;
    }
    if (startTime === endTime) {
      onError('Giờ bắt đầu và giờ kết thúc không được trùng nhau.');
      return;
    }
    const cleanPrices = prices.map((p) => ({
      menuItemId: Number(p.menuItemId),
      price: Math.max(0, Math.round(Number(p.price) || 0))
    }));
    if (new Set(cleanPrices.map((p) => p.menuItemId)).size !== cleanPrices.length) {
      onError('Mỗi món chỉ được khai báo một lần trong cùng khung giờ.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        weekdays,
        startTime,
        endTime,
        enabled,
        prices: cleanPrices
      };
      if (initial) {
        await adminApi.updateHappyHour(initial.id, payload);
        await onSaved('Đã cập nhật khung giờ vàng.');
      } else {
        await adminApi.createHappyHour(payload);
        await onSaved('Đã thêm khung giờ vàng.');
      }
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Không thể lưu khung giờ vàng.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={initial ? 'Cập nhật giờ vàng' : 'Thêm khung giờ vàng'} onClose={onClose}>
      <form onSubmit={(e) => { void handleSubmit(e); }}>
        <div className="modal-body feature-form">
          <label className="modal-field">
            <span>Tên chương trình</span>
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} />
          </label>
          <div className="modal-field">
            <span>Các thứ áp dụng</span>
            <div className="checkbox-row">
              {WEEKDAYS.map((d) => (
                <label className="checkbox-chip" key={d.value}>
                  <input
                    type="checkbox"
                    checked={weekdays.includes(d.value)}
                    onChange={() => toggleDay(d.value)}
                  />
                  <span>{d.label}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="bill-discount">
            <label className="modal-field">
              <span>Giờ bắt đầu</span>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
              />
            </label>
            <label className="modal-field">
              <span>Giờ kết thúc</span>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
              />
            </label>
          </div>
          <label className="checkbox-chip">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            <span>Đang bật chương trình</span>
          </label>
          <div className="modal-field">
            <span>Giá ưu đãi theo món</span>
            <div className="price-rows">
              {prices.map((row, idx) => (
                <div className="price-row" key={idx}>
                  <select
                    value={String(row.menuItemId)}
                    onChange={(e) =>
                      setPrices((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, menuItemId: Number(e.target.value) } : item
                        )
                      )
                    }
                  >
                    {menuItems.map((m) => (
                      <option key={m.id} value={String(m.id)}>
                        {m.name} ({formatMoney(m.price)})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={row.price}
                    onChange={(e) =>
                      setPrices((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, price: e.target.value } : item))
                      )
                    }
                    required
                  />
                  <button
                    type="button"
                    className="text-button danger"
                    onClick={() => setPrices((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    Xóa
                  </button>
                </div>
              ))}
            </div>
            <button type="button" className="text-button" onClick={addPriceRow}>
              + Thêm món ưu đãi
            </button>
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
