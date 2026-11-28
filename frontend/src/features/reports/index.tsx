import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { formatDate, formatMoney, formatTime } from '../../lib/format.ts';
import { reportsApi } from '../../services/reports.ts';
import {
  ADJUSTMENT_REASON_CODES,
  ADJUSTMENT_REASON_LABELS,
  ADJUSTMENT_REASONS,
  type AdjustmentReason,
  type ReportHourlyResponse,
  type ReportKegLoss,
  type ReportMetricValue,
  type ReportSummary,
  type ReportTopItem,
  type ReportVoidsResponse
} from '../../types/index.ts';

function formatChange(metric: ReportMetricValue | undefined, fallback: string) {
  if (!metric) return fallback;
  if (metric.changePercent === null) return 'Chưa có dữ liệu hôm qua';
  const sign = metric.changePercent >= 0 ? '+' : '';
  return `${sign}${metric.changePercent}% so với cùng giờ hôm qua`;
}

export function ReportPage({ view, onToast }: { view: string; onToast: (message: string) => void }) {
  if (view === 'reports') return <ReportsPage onToast={onToast} />;
  if (view === 'kegLoss') return <KegLossPage onToast={onToast} />;
  if (view === 'voids') return <VoidsPage onToast={onToast} />;
  if (view === 'topItems') return <TopItemsPage onToast={onToast} />;
  return null;
}

function ReportsPage({ onToast }: { onToast: (message: string) => void }) {
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [updatedAt, setUpdatedAt] = useState('');

  const loadToday = useCallback(async () => {
    try {
      const res = await reportsApi.today();
      setSummary(res);
      setUpdatedAt(formatTime(res.generatedAt || new Date().toISOString()));
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Không thể tải báo cáo hôm nay.');
    }
  }, [onToast]);

  useEffect(() => {
    void loadToday();
    const interval = window.setInterval(() => {
      void loadToday();
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [loadToday]);

  const revenue = summary?.revenue.value ?? 0;
  const cash = summary?.paymentSplit.cash ?? 0;
  const transfer = summary?.paymentSplit.transfer ?? 0;
  const totalPay = cash + transfer;
  const cashPct = totalPay > 0 ? Math.round((cash / totalPay) * 100) : 0;
  const transferPct = totalPay > 0 ? 100 - cashPct : 0;

  const hours = Array.from({ length: 14 }, (_, i) => i + 9);
  const hourMap = new Map((summary?.hourly ?? []).map((h) => [h.hour, h]));
  const maxHour = Math.max(
    1,
    ...hours.map((h) => {
      const item = hourMap.get(h);
      return Math.max(item?.today ?? 0, item?.yesterday ?? 0);
    })
  );

  return (
    <main className="page-content reports-content">
      <Heading
        title="Tổng quan hôm nay"
        subtitle="FR-16 · Doanh thu đã thu, tạm tính và tình hình hoạt động"
        action={
          <span className="report-updated">
            {updatedAt ? `Cập nhật lúc ${updatedAt}` : 'Đang tải...'}
          </span>
        }
      />
      <section className="report-metrics">
        <Metric
          label="Doanh thu đã thu"
          value={formatMoney(revenue)}
          change={formatChange(summary?.revenue, 'Hôm nay')}
        />
        <Metric
          label="Tạm tính đang mở"
          value={formatMoney(summary?.openAmount.value ?? 0)}
          change={formatChange(
            summary?.openAmount,
            `${summary?.occupiedTables.value ?? 0} bàn đang phục vụ`
          )}
        />
        <Metric
          label="Bàn đang ngồi"
          value={`${summary?.occupiedTables.value ?? 0} / ${summary?.occupiedTables.total ?? 80}`}
          change={formatChange(summary?.occupiedTables, 'Công suất hiện tại')}
        />
        <Metric
          label="Số hóa đơn"
          value={String(summary?.bills.value ?? 0)}
          change={formatChange(summary?.bills, 'Đã thanh toán hôm nay')}
        />
      </section>

      <div className="report-grid">
        <section className="panel report-panel">
          <header className="panel-header">
            <div>
              <h2 className="panel-title">Doanh thu theo giờ</h2>
              <div className="panel-subtitle">Hôm nay so với hôm qua (9g – 22g)</div>
            </div>
          </header>
          <div className="feature-hour-bars">
            {hours.map((hour) => {
              const entry = hourMap.get(hour);
              const tH = Math.round(((entry?.today ?? 0) / maxHour) * 100);
              const yH = Math.round(((entry?.yesterday ?? 0) / maxHour) * 100);
              return (
                <div
                  className="feature-hour-group"
                  key={hour}
                  title={`${hour}:00 · Hôm nay ${formatMoney(entry?.today ?? 0)} · Hôm qua ${formatMoney(entry?.yesterday ?? 0)}`}
                >
                  <span style={{ height: `${Math.max(3, tH)}%` }} />
                  <i style={{ height: `${Math.max(3, yH)}%` }} />
                </div>
              );
            })}
          </div>
          <div className="chart-labels report-labels">
            <span>09:00</span>
            <span>12:00</span>
            <span>15:00</span>
            <span>18:00</span>
            <span>22:00</span>
          </div>
          <div className="report-legend">
            <span>
              <i className="legend-dot" /> Hôm nay
            </span>
            <span>
              <i className="legend-dot yesterday" /> Hôm qua
            </span>
          </div>
        </section>

        <section className="panel payment-panel">
          <header className="panel-header">
            <div>
              <h2 className="panel-title">Phương thức thanh toán</h2>
              <div className="panel-subtitle">Tỉ lệ doanh thu đã thu hôm nay</div>
            </div>
          </header>
          <div className="payment-breakdown feature-breakdown">
            <div>
              <span>Tiền mặt</span>
              <strong>
                {cashPct}% · {formatMoney(cash)}
              </strong>
            </div>
            <div>
              <span>Chuyển khoản</span>
              <strong>
                {transferPct}% · {formatMoney(transfer)}
              </strong>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function KegLossPage({ onToast }: { onToast: (message: string) => void }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [threshold, setThreshold] = useState('5');
  const [data, setData] = useState<ReportKegLoss | null>(null);

  const loadData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      if (threshold !== '') params.set('threshold', threshold);
      const q = params.toString() ? `?${params.toString()}` : '';
      setData(await reportsApi.kegLoss(q));
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Không thể tải báo cáo hao hụt keg.');
    }
  }, [from, onToast, threshold, to]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const kegs = data?.kegs ?? [];

  return (
    <main className="page-content feature-content">
      <Heading
        title="Hao hụt keg"
        subtitle="FR-17 · Đối chiếu lượng bia xuất keg và lượng bán ra"
      />
      <div className="feature-filters panel">
        <label>
          Từ ngày
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          Đến ngày
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <label>
          Ngưỡng cảnh báo (%)
          <input
            type="number"
            min="0"
            max="100"
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
          />
        </label>
        <button
          className="button-primary"
          type="button"
          onClick={() => {
            void loadData();
          }}
        >
          Lọc báo cáo
        </button>
      </div>

      <section className="report-metrics">
        <Metric
          label="Tổng hao hụt"
          value={`${data?.totalLossLiters ?? 0} L`}
          change={data ? `${data.from} → ${data.to}` : '30 ngày gần nhất'}
        />
        <Metric
          label="Giá trị ước tính"
          value={formatMoney(data?.totalLossAmount ?? 0)}
          change="Theo giá nhập keg"
        />
        <Metric
          label="Keg đã hết"
          value={String(kegs.length)}
          change="Trong khoảng thời gian lọc"
        />
        <Metric
          label="Ngưỡng cảnh báo"
          value={`${data?.threshold ?? threshold}%`}
          change="Keg vượt ngưỡng tô đỏ"
        />
      </section>

      <section className="panel feature-panel">
        <header className="panel-header">
          <div>
            <h2 className="panel-title">Chi tiết theo keg</h2>
            <div className="panel-subtitle">
              {kegs.length} keg đã hết · Tổng hao hụt: {data?.totalLossLiters ?? 0} L ≈{' '}
              {formatMoney(data?.totalLossAmount ?? 0)}
            </div>
          </div>
        </header>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mã keg</th>
                <th>Loại bia</th>
                <th>Vòi</th>
                <th>Dung tích</th>
                <th>Đã bán</th>
                <th>Hao hụt</th>
                <th>Tỉ lệ</th>
                <th>Giá trị hao hụt</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {kegs.map((k) => (
                <tr key={k.kegId} className={k.overThreshold ? 'row-alert' : undefined}>
                  <td className="order-code">{k.code}</td>
                  <td>{k.beerName}</td>
                  <td>{k.tapName ?? '—'}</td>
                  <td>{Math.round(k.capacityMl / 1000)} L</td>
                  <td>{(k.soldMl / 1000).toFixed(1)} L</td>
                  <td>{(k.lossMl / 1000).toFixed(1)} L</td>
                  <td>{k.lossPercent}%</td>
                  <td>{formatMoney(k.lossAmount)}</td>
                  <td>
                    <span className={`status-pill${k.overThreshold ? ' danger' : ''}`}>
                      {k.overThreshold ? 'Vượt ngưỡng' : 'Bình thường'}
                    </span>
                  </td>
                </tr>
              ))}
              {!kegs.length && (
                <tr>
                  <td className="empty-state" colSpan={9}>
                    Không có keg đã hết trong khoảng thời gian này.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

const voidTypeLabels: Record<string, string> = {
  VOID: 'Hủy món',
  DISCOUNT: 'Giảm giá món',
  BILL_DISCOUNT: 'Giảm hóa đơn'
};

function VoidsPage({ onToast }: { onToast: (message: string) => void }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [staffId, setStaffId] = useState('');
  const [approverId, setApproverId] = useState('');
  const [reason, setReason] = useState('');
  const [type, setType] = useState('');
  const [data, setData] = useState<ReportVoidsResponse | null>(null);

  const loadData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      if (staffId) params.set('staffId', staffId);
      if (approverId) params.set('approverId', approverId);
      if (reason) params.set('reason', ADJUSTMENT_REASON_CODES[reason as AdjustmentReason] ?? reason);
      if (type) params.set('type', type);
      const q = params.toString() ? `?${params.toString()}` : '';
      setData(await reportsApi.voids(q));
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Không thể tải nhật ký hủy/giảm.');
    }
  }, [approverId, from, onToast, reason, staffId, to, type]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const items = data?.items ?? [];
  const people = data?.people ?? [];

  return (
    <main className="page-content feature-content">
      <Heading
        title="Nhật ký hủy / giảm"
        subtitle="FR-18 · Theo dõi thao tác điều chỉnh món và giảm giá hóa đơn"
      />
      <div className="feature-filters panel">
        <label>
          Từ ngày
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          Đến ngày
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <label>
          Nhân viên yêu cầu
          <select value={staffId} onChange={(e) => setStaffId(e.target.value)}>
            <option value="">Tất cả</option>
            {people.map((p) => (
              <option key={p.id} value={String(p.id)}>
                {p.fullName}
              </option>
            ))}
          </select>
        </label>
        <label>
          Người duyệt
          <select value={approverId} onChange={(e) => setApproverId(e.target.value)}>
            <option value="">Tất cả</option>
            {people.map((p) => (
              <option key={p.id} value={String(p.id)}>
                {p.fullName}
              </option>
            ))}
          </select>
        </label>
        <label>
          Loại
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">Tất cả loại</option>
            <option value="VOID">Hủy món</option>
            <option value="DISCOUNT">Giảm giá món</option>
            <option value="BILL_DISCOUNT">Giảm hóa đơn</option>
          </select>
        </label>
        <label>
          Lý do
          <select value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="">Tất cả lý do</option>
            {ADJUSTMENT_REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <button
          className="button-primary"
          type="button"
          onClick={() => {
            void loadData();
          }}
        >
          Lọc nhật ký
        </button>
      </div>

      <section className="report-metrics">
        <Metric
          label="Số lần hủy / giảm"
          value={String(data?.count ?? 0)}
          change={data ? `${data.from} → ${data.to}` : '7 ngày gần nhất'}
        />
        <Metric
          label="Tổng tiền điều chỉnh"
          value={formatMoney(data?.totalAmount ?? 0)}
          change="Tổng hủy món & giảm giá"
        />
        <Metric
          label="Tiền hủy món"
          value={formatMoney(data?.voidAmount ?? 0)}
          change="Các dòng VOID"
        />
        <Metric
          label="Tiền giảm giá"
          value={formatMoney(data?.discountAmount ?? 0)}
          change="Giảm món & giảm hóa đơn"
        />
      </section>

      <DataTable
        title="Nhật ký"
        subtitle={`${items.length} bản ghi`}
        columns={[
          'Thời gian',
          'Bàn',
          'Món / Hóa đơn',
          'Số lượng',
          'Số tiền',
          'Loại',
          'Lý do',
          'Yêu cầu / Duyệt'
        ]}
        rows={items.map((r) => [
          `${formatDate(r.createdAt)} ${formatTime(r.createdAt)}`,
          `Bàn ${r.tableCode}`,
          r.itemName,
          r.qty != null ? String(r.qty) : '—',
          formatMoney(r.amount),
          voidTypeLabels[r.type] ?? r.type,
          `${r.reason ? ADJUSTMENT_REASON_LABELS[r.reason] ?? r.reason : '—'}${r.note ? ` (${r.note})` : ''}`,
          `${r.requestedBy?.fullName ?? '—'} / ${r.approvedBy?.fullName ?? '—'}`
        ])}
      />
    </main>
  );
}

function TopItemsPage({ onToast }: { onToast: (message: string) => void }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sortBy, setSortBy] = useState<'qty' | 'revenue'>('qty');
  const [dateError, setDateError] = useState('');
  const [items, setItems] = useState<ReportTopItem[]>([]);
  const [hourly, setHourly] = useState<ReportHourlyResponse['hours']>([]);

  const validateDates = (nextFrom: string, nextTo: string) => {
    if (!nextFrom || !nextTo) {
      setDateError('');
      return true;
    }
    const days =
      (new Date(`${nextTo}T00:00:00`).getTime() - new Date(`${nextFrom}T00:00:00`).getTime()) /
      86400000;
    if (days < 0) {
      setDateError('Ngày bắt đầu phải trước ngày kết thúc.');
      return false;
    }
    if (days > 30) {
      setDateError('Khoảng ngày không được vượt quá 31 ngày.');
      return false;
    }
    setDateError('');
    return true;
  };

  const loadData = useCallback(async () => {
    if (!validateDates(from, to)) return;
    try {
      const topParams = new URLSearchParams();
      const hourParams = new URLSearchParams();
      if (from) {
        topParams.set('from', from);
        hourParams.set('from', from);
      }
      if (to) {
        topParams.set('to', to);
        hourParams.set('to', to);
      }
      topParams.set('by', sortBy);
      topParams.set('limit', '20');

      const hourQuery = hourParams.toString() ? `?${hourParams.toString()}` : '';
      const [topRes, hourRes] = await Promise.all([
        reportsApi.topItems(`?${topParams.toString()}`),
        reportsApi.hourly(hourQuery)
      ]);
      setItems(topRes.items);
      setHourly(hourRes.hours);
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Không thể tải báo cáo món bán chạy.');
    }
  }, [from, onToast, sortBy, to]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const top10 = items.slice(0, 10);
  const maxItemVal = Math.max(
    1,
    ...top10.map((i) => (sortBy === 'revenue' ? i.revenue : i.qty))
  );
  const hours = Array.from({ length: 13 }, (_, i) => i + 10);
  const hourMap = new Map(hourly.map((h) => [h.hour, h]));
  const maxHourVal = Math.max(1, ...hours.map((h) => hourMap.get(h)?.revenue ?? 0));
  const totalRevenue = items.reduce((sum, i) => sum + i.revenue, 0) || 1;

  return (
    <main className="page-content feature-content">
      <Heading
        title="Món bán chạy & giờ cao điểm"
        subtitle="FR-19 · Thống kê theo thời điểm thanh toán (tối đa 31 ngày)"
      />
      <div className="feature-filters panel">
        <label>
          Từ ngày
          <input
            id="report-from"
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              validateDates(e.target.value, to);
            }}
          />
        </label>
        <label>
          Đến ngày
          <input
            id="report-to"
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              validateDates(from, e.target.value);
            }}
          />
        </label>
        <label>
          Xếp theo
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'qty' | 'revenue')}
          >
            <option value="qty">Số lượng</option>
            <option value="revenue">Doanh thu</option>
          </select>
        </label>
        <button
          className="button-primary"
          type="button"
          onClick={() => {
            void loadData();
          }}
        >
          Xem báo cáo
        </button>
        {dateError && (
          <p className="form-error" role="alert">
            {dateError}
          </p>
        )}
      </div>

      <div className="report-grid feature-report-grid">
        <section className="panel report-panel">
          <header className="panel-header">
            <div>
              <h2 className="panel-title">Top 10 món bán chạy</h2>
              <div className="panel-subtitle">
                Biểu đồ theo {sortBy === 'revenue' ? 'doanh thu' : 'số lượng'}
              </div>
            </div>
          </header>
          <div className="top-item-bars">
            {top10.map((item, idx) => {
              const val = sortBy === 'revenue' ? item.revenue : item.qty;
              const height = Math.max(6, Math.round((val / maxItemVal) * 100));
              return (
                <div
                  key={item.menuItemId}
                  title={`${item.name}: ${item.qty} · ${formatMoney(item.revenue)}`}
                >
                  <span style={{ height: `${height}%` }} />
                  <small>{idx + 1}</small>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel report-panel">
          <header className="panel-header">
            <div>
              <h2 className="panel-title">Doanh thu theo giờ</h2>
              <div className="panel-subtitle">Tính theo thời điểm thanh toán (10g – 22g)</div>
            </div>
          </header>
          <div className="feature-hour-bars">
            {hours.map((h) => {
              const entry = hourMap.get(h);
              const height = Math.max(4, Math.round(((entry?.revenue ?? 0) / maxHourVal) * 100));
              return (
                <div
                  className="feature-hour-group"
                  key={h}
                  title={`${h}:00 · ${formatMoney(entry?.revenue ?? 0)} (${entry?.bills ?? 0} hóa đơn)`}
                >
                  <span style={{ height: `${height}%` }} />
                </div>
              );
            })}
          </div>
          <div className="chart-labels report-labels">
            <span>10:00</span>
            <span>13:00</span>
            <span>16:00</span>
            <span>19:00</span>
            <span>22:00</span>
          </div>
        </section>
      </div>

      <DataTable
        title="Bảng xếp hạng món"
        subtitle={`${items.length} món`}
        columns={['#', 'Món', 'Số lượng', 'Doanh thu', 'Tỉ trọng']}
        rows={items.map((item, idx) => [
          String(idx + 1),
          item.name,
          item.qty.toLocaleString('vi-VN'),
          formatMoney(item.revenue),
          `${Math.round((item.revenue / totalRevenue) * 100)}%`
        ])}
      />
    </main>
  );
}

function Heading({
  title,
  subtitle,
  action
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <span className="eyebrow">Báo cáo</span>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

function Metric({ label, value, change }: { label: string; value: string; change?: string }) {
  return (
    <article className="metric-card">
      <div className="metric-top">{label}</div>
      <div className="metric-value">{value}</div>
      <div className="metric-foot">{change || 'Dữ liệu thực tế'}</div>
    </article>
  );
}

function DataTable({
  title,
  subtitle,
  columns,
  rows
}: {
  title: string;
  subtitle: string;
  columns: string[];
  rows: string[][];
}) {
  return (
    <section className="panel feature-panel">
      <header className="panel-header">
        <div>
          <h2 className="panel-title">{title}</h2>
          <div className="panel-subtitle">{subtitle}</div>
        </div>
      </header>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column}>{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((row, index) => (
                <tr key={index}>
                  {row.map((value, cell) => (
                    <td key={cell}>{value}</td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td className="empty-state" colSpan={columns.length}>
                  Không có dữ liệu phù hợp.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
