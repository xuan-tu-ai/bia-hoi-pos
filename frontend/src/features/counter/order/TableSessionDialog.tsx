import { useEffect, useState } from 'react';
import { Modal } from '../../../components/shared/Modal.tsx';
import { formatMoney, formatTime } from '../../../lib/format.ts';
import { PrintSurface } from '../../../components/print/PrintSurface.tsx';
import {
  ADJUSTMENT_REASON_LABELS,
  type KitchenTicket,
  type MenuItem,
  type OrderAdjustment,
  type OrderRound,
  type ProvisionalBill,
  type TabDetail,
  type DiningTable,
  type User
} from '../../../types/index.ts';
import { AdjustmentDialog } from './AdjustmentDialog.tsx';
import { MoveMergeDialog } from '../move-merge/MoveMergeDialog.tsx';

type DraftLine = MenuItem & { quantity: number; note: string };

function buildRoundTickets(round: OrderRound, tableCode: string): KitchenTicket[] {
  const tickets = new Map<number, KitchenTicket>();
  round.lines.forEach((line) => {
    if (line.lineType !== 'NORMAL' || line.quantity <= 0) return;
    const existing = tickets.get(line.stationId) ?? {
      stationId: line.stationId,
      stationName: line.station || 'Chưa phân khu',
      tableCode,
      lines: []
    };
    existing.lines.push({ name: line.name, qty: line.quantity, note: line.note });
    tickets.set(line.stationId, existing);
  });
  return [...tickets.values()];
}

interface TableSessionDialogProps {
  tab: TabDetail;
  tables: DiningTable[];
  menuItems: MenuItem[];
  user: User;
  onClose: () => void;
  onAddRound: (
    items: Array<{ menuItemId: number; qty: number; note?: string | null }>
  ) => Promise<KitchenTicket[] | null>;
  onProvisional: () => Promise<ProvisionalBill | null>;
  onPayment: () => void;
  onMoveMerge: (targetTableId: number, merge: boolean) => Promise<void>;
  onAdjustment: (adjustment: OrderAdjustment) => Promise<void>;
}

const money = formatMoney;

function elapsedTime(openedAt: string | null) {
  if (!openedAt) return '';
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(openedAt).getTime()) / 60000));
  return `${Math.floor(minutes / 60)}g ${minutes % 60}p`;
}

export function TableSessionDialog({
  tab,
  tables,
  menuItems,
  user,
  onClose,
  onAddRound,
  onProvisional,
  onPayment,
  onMoveMerge,
  onAdjustment
}: TableSessionDialogProps) {
  const [category, setCategory] = useState('Tất cả');
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<DraftLine[]>([]);
  const [sending, setSending] = useState(false);
  const [sessionAction, setSessionAction] = useState<'transfer' | 'adjust' | ''>('');
  const [ticketBatch, setTicketBatch] = useState<{
    sentAt: string;
    staffName: string;
    tickets: KitchenTicket[];
  } | null>(null);
  const [ticketToPrint, setTicketToPrint] = useState<{
    sentAt: string;
    staffName: string;
    ticket: KitchenTicket;
  } | null>(null);
  const [provisionalPrint, setProvisionalPrint] = useState<ProvisionalBill | null>(null);

  const categories = ['Tất cả', ...new Set(menuItems.map((item) => item.category))];
  const searchTerm = search.trim().toLocaleLowerCase('vi');
  const filteredMenu = menuItems.filter(
    (item) =>
      (category === 'Tất cả' || item.category === category) &&
      `${item.name} ${item.shortcut}`.toLocaleLowerCase('vi').includes(searchTerm)
  );

  const changeQuantity = (itemId: number, delta: number) =>
    setDraft((lines) => {
      const existing = lines.find((line) => line.id === itemId);
      const menuItem = menuItems.find((item) => item.id === itemId);
      if (!existing && delta > 0 && menuItem && menuItem.available) {
        return [...lines, { ...menuItem, quantity: 1, note: '' }];
      }
      return lines
        .map((line) => (line.id === itemId ? { ...line, quantity: line.quantity + delta } : line))
        .filter((line) => line.quantity > 0);
    });

  const changeNote = (itemId: number, note: string) =>
    setDraft((lines) => lines.map((line) => (line.id === itemId ? { ...line, note } : line)));

  const allLines = tab.rounds.flatMap((round) => round.lines);
  const hasAdjustableLines = allLines.some(
    (line) => line.lineType === 'NORMAL' && (line.remainingQty ?? line.quantity) > 0
  );
  const draftTotal = draft.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const printing = ticketToPrint !== null || provisionalPrint !== null;

  useEffect(() => {
    if (!printing) return undefined;
    const handleAfterPrint = () => {
      setTicketToPrint(null);
      setProvisionalPrint(null);
    };
    window.addEventListener('afterprint', handleAfterPrint);
    const frame = window.requestAnimationFrame(() => window.print());
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, [printing]);

  const handleSendRound = async () => {
    if (!draft.length || sending) return;
    setSending(true);
    try {
      const tickets = await onAddRound(
        draft.map((line) => ({
          menuItemId: line.id,
          qty: line.quantity,
          note: line.note.trim() || null
        }))
      );
      if (tickets) {
        setDraft([]);
        setTicketBatch({
          sentAt: new Date().toISOString(),
          staffName: user.name,
          tickets
        });
      }
    } finally {
      setSending(false);
    }
  };

  const printProvisional = async () => {
    const bill = await onProvisional();
    if (bill) setProvisionalPrint(bill);
  };

  return (
    <Modal title={`Phiên bàn ${tab.table.code} · ${tab.table.areaName}`} onClose={onClose} wide>
      <div className="session-layout">
        <section className="menu-picker" aria-label="Chọn món">
          <div className="menu-tools">
            <label className="search-box">
              <i className="icon fa-solid fa-magnifying-glass" aria-hidden="true" />
              <span className="sr-only">Tìm món</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Tìm món hoặc mã tắt"
              />
            </label>
          </div>
          <div className="menu-categories">
            {categories.map((item) => (
              <button
                key={item}
                type="button"
                className={category === item ? 'is-selected' : ''}
                onClick={() => setCategory(item)}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="menu-items">
            {filteredMenu.map((item) => (
              <button
                className={`menu-item${!item.available ? ' is-unavailable' : ''}`}
                key={item.id}
                type="button"
                disabled={!item.available}
                onClick={() => changeQuantity(item.id, 1)}
              >
                <span>
                  <strong>
                    {item.name}
                    {!item.available && <em className="menu-item-out"> · Hết món</em>}
                  </strong>
                  <small>
                    {item.shortcut} · {item.station}
                  </small>
                </span>
                <b>
                  {item.isHappyHour && (
                    <s className="menu-price-regular">{money(item.regularPrice)}</s>
                  )}
                  {money(item.price)}
                  {item.available && <i className="icon fa-solid fa-plus" aria-hidden="true" />}
                </b>
              </button>
            ))}
          </div>
        </section>

        <section className="session-order">
          <div className="session-meta">
            <span>{tab.guestCount ? `${tab.guestCount} khách` : 'Chưa ghi số khách'}</span>
            <span>Đã ngồi {elapsedTime(tab.openedAt)}</span>
          </div>
          <h3>Lượt đang nhập</h3>
          {draft.length ? (
            <div className="draft-list">
              {draft.map((line) => (
                <div className="draft-line-wrap" key={line.id}>
                  <div className="draft-line">
                    <span>
                      {line.name}
                      <small>{money(line.price)}</small>
                    </span>
                    <div className="quantity-control">
                      <button
                        type="button"
                        aria-label={`Giảm ${line.name}`}
                        onClick={() => changeQuantity(line.id, -1)}
                      >
                        −
                      </button>
                      <b>{line.quantity}</b>
                      <button
                        type="button"
                        aria-label={`Tăng ${line.name}`}
                        onClick={() => changeQuantity(line.id, 1)}
                      >
                        +
                      </button>
                    </div>
                    <strong>{money(line.price * line.quantity)}</strong>
                  </div>
                  <input
                    className="draft-note-input"
                    type="text"
                    maxLength={200}
                    value={line.note}
                    onChange={(event) => changeNote(line.id, event.target.value)}
                    placeholder="Ghi chú món (tùy chọn)..."
                    aria-label={`Ghi chú cho ${line.name}`}
                  />
                </div>
              ))}
            </div>
          ) : (
            <p className="session-empty">Chọn món từ thực đơn để tạo lượt gọi.</p>
          )}
          <div className="draft-total">
            <span>Tạm tính lượt này</span>
            <strong>{money(draftTotal)}</strong>
          </div>
          <button
            className="button-primary session-send"
            type="button"
            disabled={!draft.length || sending}
            onClick={() => {
              void handleSendRound();
            }}
          >
            {sending ? 'Đang gửi...' : 'Gửi lượt gọi'}
          </button>

          {ticketBatch && (
            <section className="ticket-previews" aria-label="Phiếu chế biến">
              <h3>Phiếu lượt gọi · bàn {tab.table.code}</h3>
              {ticketBatch.tickets.length ? (
                ticketBatch.tickets.map((ticket) => (
                  <article className="kitchen-ticket-preview" key={ticket.stationId}>
                    <header>
                      <strong>{ticket.stationName}</strong>
                      <span>
                        {formatTime(ticketBatch.sentAt)} · {ticketBatch.staffName}
                      </span>
                    </header>
                    {ticket.lines.map((line, index) => (
                      <p key={`${line.name}-${index}`}>
                        {line.name} × {line.qty}
                        {line.note && <small>Ghi chú: {line.note}</small>}
                      </p>
                    ))}
                    <button
                      type="button"
                      className="text-button"
                      onClick={() =>
                        setTicketToPrint({
                          sentAt: ticketBatch.sentAt,
                          staffName: ticketBatch.staffName,
                          ticket
                        })
                      }
                    >
                      In phiếu
                    </button>
                  </article>
                ))
              ) : (
                <p className="session-empty">Lượt này không có món cần chế biến.</p>
              )}
            </section>
          )}

          <div className="sent-history">
            <h3>
              Lịch sử gọi món · Tổng {money(tab.total)}
            </h3>
            {tab.rounds.length ? (
              tab.rounds
                .slice()
                .reverse()
                .map((round) => (
                  <article className="round-card" key={round.id}>
                    <header>
                      <strong>{formatTime(round.sentAt)}</strong>
                      <span>{round.staffName}</span>
                    </header>
                    {round.lines.map((line) => (
                      <p
                        key={line.id}
                        className={line.lineType !== 'NORMAL' ? 'round-line-adjustment' : undefined}
                      >
                        {line.lineType === 'VOID' ? (
                          <>
                            Hủy: {line.name} × {Math.abs(line.quantity)} ({money(line.amount)})
                            {line.reason && (
                              <small>
                                {' '}
                                · {ADJUSTMENT_REASON_LABELS[line.reason] ?? line.reason}
                                {line.note ? ` (${line.note})` : ''}
                              </small>
                            )}
                          </>
                        ) : line.lineType === 'DISCOUNT' ? (
                          <>
                            Giảm giá: {line.name} ({money(line.amount)})
                            {line.reason && (
                              <small>
                                {' '}
                                · {ADJUSTMENT_REASON_LABELS[line.reason] ?? line.reason}
                                {line.note ? ` (${line.note})` : ''}
                              </small>
                            )}
                          </>
                        ) : (
                          <>
                            {line.name} × {line.quantity} · {money(line.amount)}
                            {line.note && <small> ({line.note})</small>}
                          </>
                        )}
                      </p>
                    ))}
                    <button
                      type="button"
                      className="text-button"
                      onClick={() =>
                        setTicketBatch({
                          sentAt: round.sentAt,
                          staffName: round.staffName,
                          tickets: buildRoundTickets(round, tab.table.code)
                        })
                      }
                    >
                      In lại phiếu
                    </button>
                  </article>
                ))
            ) : (
              <p className="session-empty">Chưa có lượt gọi nào.</p>
            )}
            {allLines.length > 0 && (
              <p className="session-sent-count">{allLines.length} dòng món đã gửi</p>
            )}
          </div>

          <div className="session-actions">
            <button
              type="button"
              className="button-secondary"
              disabled={tab.total <= 0}
              onClick={() => {
                void printProvisional();
              }}
            >
              In tạm tính
            </button>
            <button
              type="button"
              className="button-primary"
              disabled={tab.total <= 0}
              onClick={onPayment}
            >
              Thanh toán ({money(tab.total)})
            </button>
          </div>
          <div className="session-extra-actions">
            <button type="button" className="text-button" onClick={() => setSessionAction('transfer')}>
              Chuyển / gộp bàn
            </button>
            <button
              type="button"
              className="text-button"
              disabled={!hasAdjustableLines}
              onClick={() => setSessionAction('adjust')}
            >
              Hủy / giảm món đã gửi
            </button>
          </div>
        </section>
      </div>

      {sessionAction === 'transfer' && (
        <MoveMergeDialog
          tab={tab}
          tables={tables}
          onClose={() => setSessionAction('')}
          onSubmit={async (targetTableId, merge) => {
            await onMoveMerge(targetTableId, merge);
            setSessionAction('');
          }}
        />
      )}
      {sessionAction === 'adjust' && (
        <AdjustmentDialog
          tab={tab}
          user={user}
          onClose={() => setSessionAction('')}
          onSubmit={async (adjustment) => {
            await onAdjustment(adjustment);
            setSessionAction('');
          }}
        />
      )}
      {ticketToPrint && (
        <PrintSurface active={printing}>
          <KitchenTicketDocument
            sentAt={ticketToPrint.sentAt}
            staffName={ticketToPrint.staffName}
            ticket={ticketToPrint.ticket}
          />
        </PrintSurface>
      )}
      {provisionalPrint && (
        <PrintSurface active={printing}>
          <ProvisionalDocument bill={provisionalPrint} />
        </PrintSurface>
      )}
    </Modal>
  );
}

function KitchenTicketDocument({
  sentAt,
  staffName,
  ticket
}: {
  sentAt: string;
  staffName: string;
  ticket: KitchenTicket;
}) {
  return (
    <article className="kitchen-ticket">
      <header>
        <strong>PHIẾU CHẾ BIẾN</strong>
        <strong>{ticket.stationName}</strong>
      </header>
      <div className="kitchen-ticket-meta">
        <span>Bàn {ticket.tableCode}</span>
        <span>{formatTime(sentAt)}</span>
        <span>{staffName}</span>
      </div>
      <div className="kitchen-ticket-lines">
        {ticket.lines.map((line, index) => (
          <div key={`${line.name}-${index}`}>
            <strong>
              {line.name} × {line.qty}
            </strong>
            {line.note && <span>Ghi chú: {line.note}</span>}
          </div>
        ))}
      </div>
    </article>
  );
}

function ProvisionalDocument({ bill }: { bill: ProvisionalBill }) {
  return (
    <article className="receipt-document">
      <header className="receipt-brand">
        <strong>QUẢN LÝ QUẦY BIA</strong>
        <span>
          TẠM TÍNH · BÀN {bill.tableCode} ({bill.areaName})
        </span>
      </header>
      <div className="receipt-meta">
        <div>
          <span>Số hóa đơn</span>
          <strong>{bill.billNo}</strong>
        </div>
        <div>
          <span>Lần in</span>
          <strong>{bill.printNo}</strong>
        </div>
        <div>
          <span>Người in</span>
          <strong>{bill.printedBy}</strong>
        </div>
        <div>
          <span>Giờ</span>
          <strong>{formatTime(bill.printedAt)}</strong>
        </div>
      </div>
      <div className="receipt-table">
        <div className="receipt-table-head" aria-hidden="true">
          <span>Tên món</span>
          <span>SL</span>
          <span>Thành tiền</span>
        </div>
        <div className="receipt-lines">
          {bill.lines.map((line, index) => (
            <div className="receipt-line" key={`${line.name}-${line.unitPrice}-${index}`}>
              <span className="receipt-item-name">
                {line.name}
                {line.discount > 0 && <small className="receipt-line-sub"> (giảm {formatMoney(line.discount)})</small>}
              </span>
              <span className="receipt-item-quantity">{line.qty}</span>
              <strong>{formatMoney(line.amount)}</strong>
            </div>
          ))}
        </div>
      </div>
      <div className="receipt-summary">
        {bill.discount > 0 && (
          <div className="receipt-total">
            <span>Giảm giá</span>
            <strong>−{formatMoney(bill.discount)}</strong>
          </div>
        )}
        <div className="receipt-total grand">
          <span>Tạm tính</span>
          <strong>{formatMoney(bill.total)}</strong>
        </div>
      </div>
    </article>
  );
}
