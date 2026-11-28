import { useEffect, useState } from 'react';
import { Modal } from '../../../components/shared/Modal.tsx';
import { formatMoney } from '../../../lib/format.ts';
import { getVietQr } from '../../../services/tabs.ts';
import type { DiscountType, PaymentDetails, TabDetail, User, VietQrInfo } from '../../../types/index.ts';

interface PaymentDialogProps {
  tab: TabDetail;
  user: User;
  onClose: () => void;
  onConfirm: (payment: PaymentDetails) => Promise<void> | void;
}

const money = formatMoney;

export function PaymentDialog({ tab, user, onClose, onConfirm }: PaymentDialogProps) {
  const [method, setMethod] = useState<'cash' | 'transfer' | 'split'>('cash');
  const [received, setReceived] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [transferConfirmed, setTransferConfirmed] = useState(false);
  const [discount, setDiscount] = useState('');
  const [discountType, setDiscountType] = useState<DiscountType>('AMOUNT');
  const [approverPin, setApproverPin] = useState('');
  const [qrInfo, setQrInfo] = useState<VietQrInfo | null>(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrError, setQrError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const subtotal = tab.subtotal;
  const rawDiscount = Math.max(0, Number(discount) || 0);
  const discountValue =
    discountType === 'PERCENT'
      ? Math.round((subtotal * Math.min(100, rawDiscount)) / 100)
      : Math.min(subtotal, Math.round(rawDiscount));
  const payable = Math.max(0, subtotal - discountValue);

  const transferValue =
    method === 'cash'
      ? 0
      : method === 'transfer'
        ? payable
        : Math.max(0, Math.round(Number(transferAmount) || 0));
  const cashValue = method === 'transfer' ? 0 : Math.max(0, Math.round(Number(received) || 0));

  const needsPin = discountValue > 0 && user.role === 'staff';
  const discountApproved = !needsPin || /^\d{4,6}$/.test(approverPin.trim());
  const canComplete =
    !submitting &&
    payable >= 0 &&
    transferValue <= payable &&
    cashValue + transferValue >= payable &&
    (transferValue === 0 || transferConfirmed) &&
    discountApproved;
  const change = Math.max(0, cashValue + transferValue - payable);

  useEffect(() => {
    if (method === 'cash' || transferValue <= 0 || transferValue > payable) {
      setQrInfo(null);
      setQrError('');
      setQrLoading(false);
      return;
    }

    let active = true;
    const timer = window.setTimeout(() => {
      setQrLoading(true);
      setQrError('');
      getVietQr(tab.id, transferValue)
        .then((res) => {
          if (active) setQrInfo(res);
        })
        .catch((err: unknown) => {
          if (active) {
            setQrInfo(null);
            setQrError(err instanceof Error ? err.message : 'Không thể tạo mã VietQR.');
          }
        })
        .finally(() => {
          if (active) setQrLoading(false);
        });
    }, 200);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [method, payable, tab.id, transferValue]);

  const handleConfirm = async () => {
    if (!canComplete) return;
    const payments: PaymentDetails['payments'] = [];
    if (cashValue > 0) payments.push({ method: 'CASH', amount: cashValue });
    if (transferValue > 0) payments.push({ method: 'TRANSFER', amount: transferValue });

    setSubmitting(true);
    try {
      await onConfirm({
        ...(discountValue > 0
          ? {
              billDiscount: {
                type: discountType,
                value:
                  discountType === 'PERCENT'
                    ? Math.min(100, rawDiscount)
                    : Math.min(subtotal, Math.round(rawDiscount))
              }
            }
          : {}),
        ...(approverPin.trim() ? { approverPin: approverPin.trim() } : {}),
        payments
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal title={`Thanh toán bàn ${tab.table.code}`} onClose={onClose}>
      <div className="modal-body payment-form">
        <div className="payment-total">
          <span>Tạm tính</span>
          <strong>{money(subtotal)}</strong>
        </div>
        <div className="bill-discount">
          <label className="modal-field">
            <span>Giảm giá hóa đơn</span>
            <input
              type="number"
              min="0"
              max={discountType === 'PERCENT' ? 100 : subtotal}
              value={discount}
              onChange={(event) => setDiscount(event.target.value)}
              placeholder="0"
            />
          </label>
          <select
            value={discountType}
            onChange={(event) => setDiscountType(event.target.value as DiscountType)}
            aria-label="Loại giảm giá"
          >
            <option value="AMOUNT">₫</option>
            <option value="PERCENT">%</option>
          </select>
        </div>
        {discountValue > 0 && (
          <div className="payment-change">
            <span>Giảm giá</span>
            <strong>−{money(discountValue)}</strong>
          </div>
        )}
        <div className="payment-total">
          <span>Tổng cần thanh toán</span>
          <strong>{money(payable)}</strong>
        </div>
        {needsPin && (
          <label className="modal-field">
            <span>PIN Quản lý ca (4–6 số)</span>
            <input
              type="password"
              inputMode="numeric"
              value={approverPin}
              onChange={(event) => setApproverPin(event.target.value)}
              placeholder="Nhập PIN quản lý (VD: 1234)"
            />
          </label>
        )}
        <div className="payment-methods" role="group" aria-label="Phương thức thanh toán">
          <button
            type="button"
            className={method === 'cash' ? 'is-selected' : ''}
            aria-pressed={method === 'cash'}
            onClick={() => {
              setMethod('cash');
              setTransferConfirmed(false);
            }}
          >
            <i className="icon fa-solid fa-money-bill-wave" aria-hidden="true" />
            Tiền mặt
          </button>
          <button
            type="button"
            className={method === 'transfer' ? 'is-selected' : ''}
            aria-pressed={method === 'transfer'}
            onClick={() => {
              setMethod('transfer');
              setTransferConfirmed(false);
            }}
          >
            <i className="icon fa-solid fa-qrcode" aria-hidden="true" />
            Chuyển khoản
          </button>
          <button
            type="button"
            className={method === 'split' ? 'is-selected' : ''}
            aria-pressed={method === 'split'}
            onClick={() => {
              setMethod('split');
              setTransferConfirmed(false);
            }}
          >
            Kết hợp
          </button>
        </div>
        {method !== 'transfer' && (
          <>
            <label className="modal-field">
              <span>{method === 'split' ? 'Tiền mặt khách đưa (₫)' : 'Tiền khách đưa (₫)'}</span>
              <input
                type="number"
                min="0"
                step="1000"
                value={received}
                onChange={(event) => setReceived(event.target.value)}
                placeholder="Nhập số tiền"
              />
            </label>
            <div className="quick-cash">
              {[100000, 200000, 500000].map((amount) => (
                <button key={amount} type="button" onClick={() => setReceived(String(amount))}>
                  {money(amount)}
                </button>
              ))}
            </div>
          </>
        )}
        {method === 'split' && (
          <label className="modal-field">
            <span>Chuyển khoản (₫)</span>
            <input
              type="number"
              min="0"
              max={payable}
              value={transferAmount}
              onChange={(event) => setTransferAmount(event.target.value)}
              placeholder="Nhập số tiền chuyển khoản"
            />
          </label>
        )}
        {method !== 'cash' && transferValue > 0 && (
          <>
            <div className="qr-placeholder">
              {qrLoading ? (
                <span>Đang tạo mã VietQR...</span>
              ) : qrInfo ? (
                <>
                  <img
                    className="vietqr-image"
                    src={qrInfo.url}
                    alt={`Mã VietQR thanh toán ${money(qrInfo.amount)}`}
                  />
                  <strong>
                    {qrInfo.bank} · {qrInfo.account} ({qrInfo.accountName})
                  </strong>
                  <span>
                    Số tiền: <strong>{money(qrInfo.amount)}</strong> · Nội dung:{' '}
                    <code>{qrInfo.addInfo}</code>
                  </span>
                </>
              ) : (
                <>
                  <i className="icon fa-solid fa-qrcode" aria-hidden="true" />
                  <strong>Mã VietQR · {money(transferValue)}</strong>
                  <span>{qrError || `Nội dung: BH${tab.billNo.replace(/\D/g, '')}`}</span>
                </>
              )}
            </div>
            <label className="payment-confirm">
              <input
                type="checkbox"
                checked={transferConfirmed}
                onChange={(event) => setTransferConfirmed(event.target.checked)}
              />
              <span>Đã kiểm tra và xác nhận nhận đủ tiền chuyển khoản</span>
            </label>
          </>
        )}
        <div className="payment-change">
          <span>Tiền thừa</span>
          <strong>{money(change)}</strong>
        </div>
        {transferValue > payable && (
          <p className="form-error" role="alert">
            Số tiền chuyển khoản không được vượt quá tổng cần thanh toán.
          </p>
        )}
        {needsPin && !discountApproved && (
          <p className="form-error" role="alert">
            Vui lòng nhập PIN Quản lý ca gồm 4–6 chữ số.
          </p>
        )}
      </div>
      <footer className="modal-footer">
        <button className="button-secondary" type="button" onClick={onClose}>
          Quay lại
        </button>
        <button
          className="button-primary"
          type="button"
          disabled={!canComplete}
          onClick={() => {
            void handleConfirm();
          }}
        >
          {submitting ? 'Đang thanh toán...' : 'Hoàn tất thanh toán'}
        </button>
      </footer>
    </Modal>
  );
}
