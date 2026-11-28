import { useState } from 'react';
import { Modal } from '../../../components/shared/Modal.tsx';
import { formatMoney } from '../../../lib/format.ts';
import {
  ADJUSTMENT_REASONS,
  type AdjustmentReason,
  type DiscountType,
  type OrderAdjustment,
  type TabDetail,
  type User
} from '../../../types/index.ts';

interface AdjustmentDialogProps {
  tab: TabDetail;
  user: User;
  onClose: () => void;
  onSubmit: (adjustment: OrderAdjustment) => Promise<void> | void;
}

export function AdjustmentDialog({ tab, user, onClose, onSubmit }: AdjustmentDialogProps) {
  const [selectedLineId, setSelectedLineId] = useState('');
  const [action, setAction] = useState<'void' | 'discount'>('void');
  const [quantity, setQuantity] = useState('1');
  const [discountType, setDiscountType] = useState<DiscountType>('AMOUNT');
  const [discountValue, setDiscountValue] = useState('');
  const [reason, setReason] = useState<AdjustmentReason>(ADJUSTMENT_REASONS[0]);
  const [note, setNote] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);

  const lines = tab.rounds.flatMap((round) =>
    round.lines
      .filter((line) => line.lineType === 'NORMAL' && (line.remainingQty ?? line.quantity) > 0)
      .map((line) => ({
        ...line,
        remaining: line.remainingQty ?? line.quantity,
        remainingAmount: line.netAmount ?? line.quantity * line.price
      }))
  );
  const selectedLine = lines.find((line) => String(line.id) === selectedLineId);

  const parsedQty = Number(quantity);
  const parsedDiscount = Number(discountValue);
  const needsPin = user.role === 'staff';
  const pinValid = !needsPin || /^\d{4,6}$/.test(pin.trim());
  const noteValid = reason !== 'Khác' || note.trim().length > 0;
  const voidValid =
    action !== 'void' ||
    (Boolean(selectedLine) &&
      Number.isInteger(parsedQty) &&
      parsedQty >= 1 &&
      parsedQty <= (selectedLine?.remaining ?? 0));
  const discountValid =
    action !== 'discount' ||
    (Boolean(selectedLine) &&
      Number.isFinite(parsedDiscount) &&
      parsedDiscount > 0 &&
      (discountType === 'PERCENT'
        ? parsedDiscount <= 100
        : parsedDiscount <= (selectedLine?.remainingAmount ?? 0)));

  const canSubmit = Boolean(selectedLine) && pinValid && noteValid && voidValid && discountValid && !busy;

  const handleConfirm = async () => {
    if (!selectedLine || !canSubmit) return;
    setBusy(true);
    try {
      await onSubmit({
        lineId: selectedLine.id,
        action,
        quantity: parsedQty,
        discountType,
        discountValue: parsedDiscount,
        reason,
        note,
        approverPin: pin.trim() || undefined
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Hủy / giảm món đã gửi" onClose={onClose}>
      <div className="modal-body feature-form">
        <label className="modal-field">
          <span>Món đã gửi</span>
          <select
            value={selectedLineId}
            onChange={(event) => {
              setSelectedLineId(event.target.value);
              setQuantity('1');
            }}
          >
            <option value="">Chọn món</option>
            {lines.map((line) => (
              <option key={line.id} value={String(line.id)}>
                {line.name} · còn {line.remaining} ({formatMoney(line.remainingAmount)})
              </option>
            ))}
          </select>
        </label>
        <label className="modal-field">
          <span>Thao tác</span>
          <select value={action} onChange={(event) => setAction(event.target.value as 'void' | 'discount')}>
            <option value="void">Hủy món</option>
            <option value="discount">Giảm giá món</option>
          </select>
        </label>
        {action === 'void' ? (
          <label className="modal-field">
            <span>Số lượng hủy</span>
            <input
              type="number"
              min="1"
              max={selectedLine?.remaining || 1}
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
            />
          </label>
        ) : (
          <div className="bill-discount">
            <label className="modal-field">
              <span>Giá trị giảm</span>
              <input
                type="number"
                min="1"
                max={discountType === 'PERCENT' ? 100 : selectedLine?.remainingAmount || undefined}
                value={discountValue}
                onChange={(event) => setDiscountValue(event.target.value)}
                placeholder={discountType === 'PERCENT' ? 'VD: 20' : 'VD: 15000'}
              />
            </label>
            <select
              value={discountType}
              onChange={(event) => setDiscountType(event.target.value as DiscountType)}
              aria-label="Loại giảm giá món"
            >
              <option value="AMOUNT">₫</option>
              <option value="PERCENT">%</option>
            </select>
          </div>
        )}
        <label className="modal-field">
          <span>Lý do bắt buộc</span>
          <select value={reason} onChange={(event) => setReason(event.target.value as AdjustmentReason)}>
            {ADJUSTMENT_REASONS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        {reason === 'Khác' && (
          <label className="modal-field">
            <span>Ghi chú lý do (bắt buộc)</span>
            <input value={note} onChange={(event) => setNote(event.target.value)} required maxLength={200} />
          </label>
        )}
        {reason !== 'Khác' && (
          <label className="modal-field">
            <span>Ghi chú thêm (không bắt buộc)</span>
            <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} />
          </label>
        )}
        {needsPin && (
          <label className="modal-field">
            <span>PIN Quản lý ca (4–6 số)</span>
            <input
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(event) => setPin(event.target.value)}
              placeholder="Nhập PIN quản lý (VD: 1234)"
            />
          </label>
        )}
      </div>
      <footer className="modal-footer">
        <button className="button-secondary" type="button" onClick={onClose}>
          Hủy
        </button>
        <button className="button-primary" type="button" disabled={!canSubmit} onClick={() => { void handleConfirm(); }}>
          {busy ? 'Đang xử lý...' : 'Xác nhận'}
        </button>
      </footer>
    </Modal>
  );
}
