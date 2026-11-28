import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { can } from '../../../lib/permissions.ts';
import { formatDate, formatMoney, formatTime } from '../../../lib/format.ts';
import { counterApi } from '../../../services/counter.ts';
import type { ShiftRecord, User } from '../../../types/index.ts';

interface ShiftPageProps {
  user: User;
  isOpen: boolean;
  setIsOpen: Dispatch<SetStateAction<boolean>>;
  onToast: (message: string) => void;
}

export function ShiftPage({ user, isOpen, setIsOpen, onToast }: ShiftPageProps) {
  const [current, setCurrent] = useState<ShiftRecord | null>(null);
  const [history, setHistory] = useState<ShiftRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [openingCash, setOpeningCash] = useState('2000000');
  const [countedCash, setCountedCash] = useState('');
  const [busy, setBusy] = useState(false);
  const canViewHistory = can(user, 'shifts:close');

  const loadShift = useCallback(async () => {
    try {
      const [activeShift, pastShifts] = await Promise.all([
        counterApi.getCurrentShift(),
        canViewHistory ? counterApi.listShifts().catch(() => []) : Promise.resolve([])
      ]);
      setCurrent(activeShift);
      setHistory(pastShifts);
      setIsOpen(Boolean(activeShift));
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Không thể tải thông tin ca.');
    } finally {
      setLoading(false);
    }
  }, [canViewHistory, onToast, setIsOpen]);

  useEffect(() => {
    void loadShift();
  }, [loadShift]);

  const lastClosed = history.find((s) => s.status === 'CLOSED') ?? null;
  const expectedCash = current ? current.expectedCash : 0;

  const handleOpenShift = async () => {
    setBusy(true);
    try {
      await counterApi.openShift(Math.max(0, Math.round(Number(openingCash) || 0)));
      onToast('Đã mở ca làm việc.');
      await loadShift();
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Không thể mở ca.');
    } finally {
      setBusy(false);
    }
  };

  const handleCloseShift = async () => {
    if (!current) return;
    setBusy(true);
    try {
      await counterApi.closeShift(current.id, Math.max(0, Math.round(Number(countedCash) || 0)));
      setCountedCash('');
      onToast('Đã đóng ca làm việc.');
      await loadShift();
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Không thể đóng ca.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page-content feature-content">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Phân hệ Quầy</span>
          <h1>Mở / đóng ca</h1>
          <p>FR-09 · Theo dõi tiền đầu ca, doanh thu và chênh lệch</p>
        </div>
        <span className={`status-pill${isOpen ? '' : ' pending'}`}>
          {isOpen ? 'Ca đang mở' : 'Chưa mở ca'}
        </span>
      </div>
      <section className="report-metrics">
        <Metric label="Tiền đầu ca" value={formatMoney(current ? current.openingCash : 0)} />
        <Metric label="Tiền mặt thu trong ca" value={formatMoney(current ? current.cashSales : 0)} />
        <Metric label="Chuyển khoản" value={formatMoney(current ? current.transferSales : 0)} />
        <Metric label="Dự kiến trong két" value={formatMoney(expectedCash)} />
      </section>
      <section className="panel shift-page-card">
        <header className="panel-header">
          <div>
            <h2 className="panel-title">
              {loading
                ? 'Đang tải...'
                : current
                  ? `Ca hiện tại · mở lúc ${formatTime(current.openedAt)}`
                  : 'Hiện chưa có ca mở'}
            </h2>
            <div className="panel-subtitle">
              {current
                ? `Nhân viên mở ca: ${current.staff.fullName}`
                : lastClosed
                  ? `Ca gần nhất: ${lastClosed.staff.fullName} · thu TM ${formatMoney(lastClosed.cashSales)}, CK ${formatMoney(lastClosed.transferSales)}`
                  : `Người thao tác: ${user.name}`}
            </div>
          </div>
          {!loading &&
            (!current ? (
              <button
                className="button-primary"
                type="button"
                disabled={busy}
                onClick={() => {
                  void handleOpenShift();
                }}
              >
                Mở ca
              </button>
            ) : (
              canViewHistory && (
                <button
                  className="button-secondary"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    void handleCloseShift();
                  }}
                >
                  Đóng ca
                </button>
              )
            ))}
        </header>
        {!loading && !current && (
          <div className="shift-close-form">
            <label className="modal-field">
              <span>Tiền mặt đầu ca (₫)</span>
              <input
                type="number"
                min="0"
                step="10000"
                value={openingCash}
                onChange={(event) => setOpeningCash(event.target.value)}
                placeholder="Nhập tiền đầu ca"
              />
            </label>
          </div>
        )}
        {!loading && current && (
          <div className="shift-close-form">
            <label className="modal-field">
              <span>Tiền mặt đếm được (₫)</span>
              <input
                type="number"
                min="0"
                step="1000"
                value={countedCash}
                onChange={(event) => setCountedCash(event.target.value)}
                placeholder="Nhập số tiền trong két"
              />
            </label>
            <div className="shift-difference">
              <span>
                Dự kiến trong két: <strong>{formatMoney(expectedCash)}</strong>
              </span>
              <span>
                Chênh lệch:{' '}
                <strong>{formatMoney((Number(countedCash) || 0) - expectedCash)}</strong>
              </span>
            </div>
            {!canViewHistory && (
              <p className="form-hint">Chỉ Quản lý ca hoặc Chủ quán mới có thể đóng ca.</p>
            )}
          </div>
        )}
      </section>

      {canViewHistory && history.length > 0 && (
        <section className="panel table-panel">
          <header className="panel-header">
            <div>
              <h2 className="panel-title">Lịch sử ca gần đây</h2>
              <div className="panel-subtitle">{history.length} ca gần nhất</div>
            </div>
          </header>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Mở ca</th>
                  <th>Đóng ca</th>
                  <th>Đầu ca</th>
                  <th>Tiền mặt</th>
                  <th>Chuyển khoản</th>
                  <th>Thực đếm</th>
                  <th>Chênh lệch</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {history.map((s) => (
                  <tr key={s.id}>
                    <td>
                      {formatDate(s.openedAt)} {formatTime(s.openedAt)} ({s.staff.fullName})
                    </td>
                    <td>
                      {s.closedAt
                        ? `${formatTime(s.closedAt)} (${s.closedBy?.fullName ?? '—'})`
                        : '—'}
                    </td>
                    <td>{formatMoney(s.openingCash)}</td>
                    <td>{formatMoney(s.cashSales)}</td>
                    <td>{formatMoney(s.transferSales)}</td>
                    <td>{s.countedCash != null ? formatMoney(s.countedCash) : '—'}</td>
                    <td>{s.difference != null ? formatMoney(s.difference) : '—'}</td>
                    <td>
                      <span className={`status-pill${s.status === 'OPEN' ? '' : ' pending'}`}>
                        {s.status === 'OPEN' ? 'Đang mở' : 'Đã đóng'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <article className="metric-card">
      <div className="metric-top">{label}</div>
      <div className="metric-value">{value}</div>
      <div className="metric-foot">Dữ liệu thực tế</div>
    </article>
  );
}
