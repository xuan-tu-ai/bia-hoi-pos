import { useCallback, useEffect, useState } from 'react';
import { Modal } from '../../../components/shared/Modal.tsx';
import { formatTime } from '../../../lib/format.ts';
import { ApiError } from '../../../services/client.ts';
import { counterApi } from '../../../services/counter.ts';
import type { AvailableKeg, TapInfo } from '../../../types/index.ts';

export function TapPage({ onToast }: { onToast: (message: string) => void }) {
  const [taps, setTaps] = useState<TapInfo[]>([]);
  const [inStockKegs, setInStockKegs] = useState<AvailableKeg[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmTap, setConfirmTap] = useState<TapInfo | null>(null);
  const [warnEarly, setWarnEarly] = useState<{ tap: TapInfo; message: string } | null>(null);
  const [selectedKegId, setSelectedKegId] = useState('');
  const [busy, setBusy] = useState(false);

  const loadTaps = useCallback(async () => {
    try {
      const res = await counterApi.getTaps();
      setTaps(res.taps);
      setInStockKegs(res.inStockKegs);
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Không thể tải danh sách vòi bia.');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void loadTaps();
  }, [loadTaps]);

  const orderedKegsForTap = (tap: TapInfo | null) => {
    if (!tap?.currentKeg) return inStockKegs;
    const beerName = tap.currentKeg.beerName;
    const same = inStockKegs.filter((k) => k.beerName === beerName);
    const others = inStockKegs.filter((k) => k.beerName !== beerName);
    return [...same, ...others];
  };

  const openReplaceDialog = (tap: TapInfo) => {
    const candidates = orderedKegsForTap(tap);
    setSelectedKegId(candidates[0] ? String(candidates[0].id) : '');
    setConfirmTap(tap);
  };

  const executeChange = async (tap: TapInfo, kegId: number, confirm: boolean) => {
    setBusy(true);
    try {
      await counterApi.changeTapKeg(tap.id, kegId, confirm);
      const chosen = inStockKegs.find((k) => k.id === kegId);
      onToast(`Đã thay ${chosen?.code ?? 'keg mới'} cho ${tap.name}.`);
      setConfirmTap(null);
      setWarnEarly(null);
      setSelectedKegId('');
      await loadTaps();
    } catch (error) {
      if (error instanceof ApiError && error.code === 'KEG_NOT_FINISHED' && !confirm) {
        setWarnEarly({ tap, message: error.message });
      } else {
        onToast(error instanceof Error ? error.message : 'Không thể thay keg.');
      }
    } finally {
      setBusy(false);
    }
  };

  const modalKegs = orderedKegsForTap(confirmTap);

  return (
    <main className="page-content feature-content">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Phân hệ Quầy</span>
          <h1>Vòi bia & thay keg</h1>
          <p>FR-10 · Theo dõi keg đang dùng và thể tích bia đã bán</p>
        </div>
      </div>

      {loading ? (
        <p>Đang tải danh sách vòi bia...</p>
      ) : (
        <div className="tap-grid">
          {taps.map((tap) => {
            const keg = tap.currentKeg;
            const soldLiters = keg ? Number((keg.soldMl / 1000).toFixed(1)) : 0;
            const capLiters = keg ? Math.round(keg.capacityMl / 1000) : 50;
            const pct = keg ? Math.min(100, keg.percent) : 0;
            return (
              <article className="panel tap-card" key={tap.id}>
                <header>
                  <span className="tap-icon">
                    <i className="icon fa-solid fa-beer-mug-empty" />
                  </span>
                  <div>
                    <h2>{tap.name}</h2>
                    <p>
                      {keg
                        ? `${keg.beerName} · ${keg.code}${keg.tappedAt ? ` (gắn ${formatTime(keg.tappedAt)})` : ''}`
                        : 'Chưa gắn keg'}
                    </p>
                  </div>
                  <span className="status-pill">{keg ? 'Đang dùng' : 'Sẵn sàng'}</span>
                </header>
                <div className="tap-progress-label">
                  <span>Đã bán</span>
                  <strong>
                    {soldLiters} / {capLiters} L
                  </strong>
                </div>
                <div className="tap-progress">
                  <span style={{ width: `${pct}%` }} />
                </div>
                <div className="tap-card-footer">
                  <span>
                    Còn khoảng {Math.max(0, Number((capLiters - soldLiters).toFixed(1)))} L (
                    {keg ? `${keg.percent}%` : '0%'})
                  </span>
                  <button
                    className="button-secondary"
                    type="button"
                    onClick={() => openReplaceDialog(tap)}
                  >
                    Thay keg
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {confirmTap && !warnEarly && (
        <Modal title={`Thay keg · ${confirmTap.name}`} onClose={() => setConfirmTap(null)}>
          <div className="modal-body">
            <p>
              <strong>{confirmTap.name}</strong>{' '}
              {confirmTap.currentKeg
                ? `đang dùng ${confirmTap.currentKeg.code} (${confirmTap.currentKeg.beerName}).`
                : 'hiện chưa gắn keg.'}
            </p>
            {confirmTap.currentKeg && confirmTap.currentKeg.percent < 90 && (
              <p className="feature-note" role="alert">
                Lưu ý: Keg hiện tại mới bán {confirmTap.currentKeg.percent}% (dưới 90%). Khi thay,
                phần còn lại sẽ tính vào hao hụt.
              </p>
            )}
            {modalKegs.length > 0 ? (
              <label className="modal-field">
                <span>Chọn keg trong kho</span>
                <select
                  value={selectedKegId}
                  onChange={(event) => setSelectedKegId(event.target.value)}
                >
                  {modalKegs.map((keg) => (
                    <option key={keg.id} value={String(keg.id)}>
                      {keg.code} · {keg.beerName} · {Math.round(keg.capacityMl / 1000)} L
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="form-error" role="alert">
                Không còn keg nào trong kho.
              </p>
            )}
          </div>
          <footer className="modal-footer">
            <button
              className="button-secondary"
              type="button"
              onClick={() => {
                setConfirmTap(null);
                setSelectedKegId('');
              }}
            >
              Hủy
            </button>
            <button
              className="button-primary"
              type="button"
              disabled={!selectedKegId || busy}
              onClick={() => {
                void executeChange(confirmTap, Number(selectedKegId), false);
              }}
            >
              {busy ? 'Đang thay...' : 'Thay keg'}
            </button>
          </footer>
        </Modal>
      )}

      {warnEarly && (
        <Modal title="Xác nhận thay keg sớm" onClose={() => setWarnEarly(null)}>
          <div className="modal-body">
            <p className="feature-note" role="alert">
              {warnEarly.message}
            </p>
            <p className="form-hint">
              Phần bia còn lại sẽ được chốt vào báo cáo hao hụt keg. Bạn vẫn muốn thay sang keg mới?
            </p>
          </div>
          <footer className="modal-footer">
            <button
              className="button-secondary"
              type="button"
              onClick={() => setWarnEarly(null)}
            >
              Hủy
            </button>
            <button
              className="button-primary"
              type="button"
              disabled={busy || !selectedKegId}
              onClick={() => {
                void executeChange(warnEarly.tap, Number(selectedKegId), true);
              }}
            >
              {busy ? 'Đang thay...' : 'Chắc chắn thay'}
            </button>
          </footer>
        </Modal>
      )}
    </main>
  );
}
