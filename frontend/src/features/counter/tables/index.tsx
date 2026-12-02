import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  addRound,
  adjustOrderLine,
  getMenu,
  getPosData,
  getTabDetail,
  markProvisional,
  moveTable,
  openTable,
  payTable
} from '../../../services/tabs.ts';
import { ApiError } from '../../../services/client.ts';
import { formatMoney } from '../../../lib/format.ts';
import { can } from '../../../lib/permissions.ts';
import { useAuth } from '../../../hooks/use-auth.ts';
import { DashboardLayout } from '../../../components/layout/DashboardLayout.tsx';
import { Modal } from '../../../components/shared/Modal.tsx';
import { PrintReceipt } from '../../../components/print/Receipt.tsx';
import { TableSessionDialog } from '../order/TableSessionDialog.tsx';
import { PaymentDialog } from '../payment/PaymentDialog.tsx';
import { FeatureRouter } from '../../FeatureRouter.tsx';
import { ModuleLoader } from '../../ModuleLoader.tsx';
import type {
  CompletedBill,
  DiningTable,
  KitchenTicket,
  MenuItem,
  OrderAdjustment,
  PaymentDetails,
  PosData,
  ProvisionalBill,
  TabDetail
} from '../../../types/index.ts';

const money = formatMoney;

function elapsedTime(openedAt: string | null) {
  if (!openedAt) return '';
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(openedAt).getTime()) / 60000));
  return `${Math.floor(minutes / 60)}g ${minutes % 60}p`;
}

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<PosData | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [areaId, setAreaId] = useState<number | null>(null);
  const [activeView, setActiveView] = useState(() =>
    can(user, 'reports:today') ? 'reports' : 'tables'
  );
  const [selectedTabId, setSelectedTabId] = useState<number | null>(null);
  const [selectedTab, setSelectedTab] = useState<TabDetail | null>(null);
  const [paymentTab, setPaymentTab] = useState<TabDetail | null>(null);
  const [openTargetTable, setOpenTargetTable] = useState<DiningTable | null>(null);
  const [shiftOpen, setShiftOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [receipt, setReceipt] = useState<CompletedBill | null>(null);

  const refreshPos = useCallback(async () => {
    const [nextData, nextMenu] = await Promise.all([getPosData(), getMenu()]);
    setData(nextData);
    setMenuItems(nextMenu);
    setShiftOpen(Boolean(nextData.shift));
    return nextData;
  }, []);

  const loadSelectedTab = useCallback(async (tabId: number) => {
    try {
      const detail = await getTabDetail(tabId);
      if (detail.status !== 'OPEN') {
        setSelectedTabId(null);
        setSelectedTab(null);
        setPaymentTab(null);
        return null;
      }
      setSelectedTab(detail);
      return detail;
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Không thể tải chi tiết phiên bàn.');
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    const tick = async () => {
      try {
        const nextData = await refreshPos();
        if (!active) return;
        if (selectedTabId !== null) {
          const stillOpen = nextData.tables.some((t) => t.tabId === selectedTabId);
          if (stillOpen) {
            await loadSelectedTab(selectedTabId);
          } else {
            setSelectedTabId(null);
            setSelectedTab(null);
            setPaymentTab(null);
          }
        }
      } catch (error) {
        if (active) {
          setToast(error instanceof Error ? error.message : 'Không thể tải dữ liệu quầy.');
        }
      }
    };

    void tick();
    const interval = window.setInterval(() => {
      void tick();
    }, 3000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [loadSelectedTab, refreshPos, selectedTabId]);

  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(() => setToast(''), 3500);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const activeAreaId = data?.areas.some((area) => area.id === areaId)
    ? areaId
    : (data?.areas[0]?.id ?? null);

  const tables = useMemo(
    () => (data?.tables ?? []).filter((table) => table.areaId === activeAreaId),
    [activeAreaId, data?.tables]
  );

  const handleTableClick = async (table: DiningTable) => {
    if (table.status === 'empty' || table.tabId === null) {
      setOpenTargetTable(table);
      return;
    }
    setSelectedTabId(table.tabId);
    await loadSelectedTab(table.tabId);
  };

  const handleOpenTable = async (guestCount: number | null) => {
    if (!openTargetTable) return;
    try {
      const created = await openTable(openTargetTable.id, guestCount);
      setOpenTargetTable(null);
      await refreshPos();
      setSelectedTabId(created.id);
      await loadSelectedTab(created.id);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'TABLE_ALREADY_OPEN') {
        const existingTabId = (error.details as { tabId?: number } | undefined)?.tabId;
        setOpenTargetTable(null);
        setToast(error.message);
        await refreshPos();
        if (existingTabId) {
          setSelectedTabId(existingTabId);
          await loadSelectedTab(existingTabId);
        }
      } else {
        setToast(error instanceof Error ? error.message : 'Không thể mở bàn.');
      }
    }
  };

  const handleAddRound = async (
    items: Array<{ menuItemId: number; qty: number; note?: string | null }>
  ): Promise<KitchenTicket[] | null> => {
    if (selectedTabId === null) return null;
    try {
      const res = await addRound(selectedTabId, items);
      await Promise.all([refreshPos(), loadSelectedTab(selectedTabId)]);
      return res.tickets;
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Không thể gửi lượt gọi.');
      return null;
    }
  };

  const handleProvisional = async (): Promise<ProvisionalBill | null> => {
    if (selectedTabId === null) return null;
    try {
      const bill = await markProvisional(selectedTabId);
      await Promise.all([refreshPos(), loadSelectedTab(selectedTabId)]);
      setToast(`Đã ghi nhận in tạm tính (lần ${bill.printNo}).`);
      return bill;
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Không thể in tạm tính.');
      return null;
    }
  };

  const handlePayment = async (payment: PaymentDetails) => {
    if (!paymentTab) return;
    try {
      const bill = await payTable(paymentTab.id, payment);
      await refreshPos();
      setSelectedTabId(null);
      setSelectedTab(null);
      setPaymentTab(null);
      setReceipt(bill);
      setToast('Đã hoàn tất thanh toán. Bàn đã trở về trạng thái trống.');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Không thể hoàn tất thanh toán.');
    }
  };

  const handleMoveMerge = async (targetTableId: number, merge: boolean): Promise<boolean> => {
    if (selectedTabId === null) return false;
    try {
      await moveTable(selectedTabId, targetTableId, merge);
      await refreshPos();
      setSelectedTabId(null);
      setSelectedTab(null);
      setToast(merge ? 'Đã gộp phiên bàn.' : 'Đã chuyển bàn.');
      return true;
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Không thể chuyển hoặc gộp bàn.');
      return false;
    }
  };

  const handleAdjustment = async (adjustment: OrderAdjustment): Promise<boolean> => {
    if (selectedTabId === null) return false;
    try {
      await adjustOrderLine(adjustment);
      await Promise.all([refreshPos(), loadSelectedTab(selectedTabId)]);
      setToast(adjustment.action === 'void' ? 'Đã ghi nhận hủy món.' : 'Đã ghi nhận giảm giá.');
      return true;
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Không thể điều chỉnh món.');
      return false;
    }
  };

  if (!user) return null;
  if (!data) {
    return (
      <main className="page-content">
        <p>{toast || 'Đang tải dữ liệu quầy...'}</p>
      </main>
    );
  }

  return (
    <>
      <DashboardLayout
        user={user}
        occupiedCount={data.occupied}
        shift={data.shift}
        activeView={activeView}
        onNavigate={(view) => setActiveView(view)}
      >
        <ModuleLoader view={activeView} user={user}>
          {activeView === 'tables' ? (
            <main className="page-content pos-content">
              <div className="page-heading">
                <div>
                  <span className="eyebrow">Phân hệ Quầy</span>
                  <h1>Sơ đồ bàn</h1>
                  <p>Chọn bàn để mở phiên hoặc tiếp tục phục vụ khách.</p>
                </div>
                <div className="shift-reminder">
                  <span className="shift-dot" />
                  {data.shift ? `Ca đang mở (${data.shift.openedBy.fullName})` : 'Chưa mở ca'}
                </div>
              </div>
              <section className="pos-summary" aria-label="Tình trạng bàn">
                <div className="pos-summary-item">
                  <span className="table-state-dot empty" />
                  Bàn trống <strong>{Math.max(0, data.totalTables - data.occupied)}</strong>
                </div>
                <div className="pos-summary-item">
                  <span className="table-state-dot occupied" />
                  Đang ngồi{' '}
                  <strong>
                    {data.occupied}/{data.totalTables}
                  </strong>
                </div>
                <div className="pos-summary-item">
                  <span className="table-state-dot provisional" />
                  Tạm tính đang mở <strong>{money(data.openAmount)}</strong>
                </div>
              </section>
              <section className="panel floor-panel">
                <header className="floor-toolbar">
                  <div className="area-tabs" role="tablist" aria-label="Chọn khu vực">
                    {data.areas.map((area) => (
                      <button
                        key={area.id}
                        type="button"
                        role="tab"
                        aria-selected={activeAreaId === area.id}
                        className={`area-tab${activeAreaId === area.id ? ' is-active' : ''}`}
                        onClick={() => setAreaId(area.id)}
                      >
                        {area.name}
                        <span>{area.count}</span>
                      </button>
                    ))}
                  </div>
                  <div className="floor-legend" aria-label="Chú thích trạng thái">
                    <span>
                      <i className="table-state-dot empty" />
                      Trống
                    </span>
                    <span>
                      <i className="table-state-dot occupied" />
                      Đang ngồi
                    </span>
                    <span>
                      <i className="table-state-dot provisional" />
                      Tạm tính
                    </span>
                  </div>
                </header>
                <div className="table-grid" role="list" aria-label="Bàn trong khu vực">
                  {tables.map((table) => (
                    <button
                      key={table.id}
                      type="button"
                      role="listitem"
                      className={`table-tile table-${table.status}`}
                      onClick={() => {
                        void handleTableClick(table);
                      }}
                      aria-label={`Bàn ${table.code}, ${
                        table.status === 'empty'
                          ? 'trống'
                          : `${money(table.total)}, ${elapsedTime(table.openedAt)}`
                      }`}
                    >
                      <span className="table-number">{table.code}</span>
                      {table.status === 'empty' ? (
                        <span className="table-tile-hint">Mở bàn</span>
                      ) : (
                        <>
                          <span className="table-total">{money(table.total)}</span>
                          <span className="table-elapsed">{elapsedTime(table.openedAt)}</span>
                        </>
                      )}
                    </button>
                  ))}
                </div>
              </section>
            </main>
          ) : (
            <FeatureRouter
              view={activeView}
              user={user}
              shiftOpen={shiftOpen}
              setShiftOpen={setShiftOpen}
              onToast={setToast}
            />
          )}
        </ModuleLoader>
      </DashboardLayout>

      {openTargetTable && (
        <OpenTableDialog
          tableCode={openTargetTable.code}
          onCancel={() => setOpenTargetTable(null)}
          onConfirm={(guestCount) => {
            void handleOpenTable(guestCount);
          }}
        />
      )}
      {selectedTab && (
        <TableSessionDialog
          tab={selectedTab}
          tables={data.tables}
          menuItems={menuItems}
          user={user}
          onClose={() => {
            setSelectedTabId(null);
            setSelectedTab(null);
          }}
          onAddRound={handleAddRound}
          onProvisional={handleProvisional}
          onPayment={() => setPaymentTab(selectedTab)}
          onMoveMerge={handleMoveMerge}
          onAdjustment={handleAdjustment}
        />
      )}
      {paymentTab && (
        <PaymentDialog
          tab={paymentTab}
          user={user}
          onClose={() => setPaymentTab(null)}
          onConfirm={handlePayment}
        />
      )}
      {receipt && <PrintReceipt receipt={receipt} onClose={() => setReceipt(null)} />}
      <div className="toast-region" aria-live="polite">
        {toast && (
          <div className="toast" role="status">
            {toast}
          </div>
        )}
      </div>
    </>
  );
}

function OpenTableDialog({
  tableCode,
  onCancel,
  onConfirm
}: {
  tableCode: string;
  onCancel: () => void;
  onConfirm: (guestCount: number | null) => void;
}) {
  const [guestCount, setGuestCount] = useState('');
  return (
    <Modal title={`Mở bàn ${tableCode}`} onClose={onCancel}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onConfirm(guestCount ? Number(guestCount) : null);
        }}
      >
        <div className="modal-body">
          <label className="modal-field">
            <span>
              Số khách <small>(không bắt buộc)</small>
            </span>
            <input
              type="number"
              min="1"
              max="200"
              value={guestCount}
              onChange={(event) => setGuestCount(event.target.value)}
              placeholder="Nhập số khách"
              autoFocus
            />
          </label>
        </div>
        <footer className="modal-footer">
          <button className="button-secondary" type="button" onClick={onCancel}>
            Hủy
          </button>
          <button className="button-primary" type="submit">
            Mở bàn
          </button>
        </footer>
      </form>
    </Modal>
  );
}
