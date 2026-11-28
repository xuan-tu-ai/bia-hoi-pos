import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Modal } from '../../../components/shared/Modal.tsx';
import { adminApi } from '../../../services/admin.ts';
import type { AdminStaff, BackendRole } from '../../../types/index.ts';

const roleLabels: Record<BackendRole, string> = {
  COUNTER: 'Nhân viên quầy',
  SHIFT_MANAGER: 'Quản lý ca',
  OWNER: 'Chủ quán'
};

export function StaffPage({ onToast }: { onToast: (message: string) => void }) {
  const [staffList, setStaffList] = useState<AdminStaff[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<AdminStaff | 'new' | null>(null);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    try {
      setStaffList(await adminApi.listStaff());
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Không thể tải danh sách nhân viên.');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void loadStaff();
  }, [loadStaff]);

  const visibleStaff = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('vi');
    return staffList.filter((s) =>
      `${s.fullName} ${s.email} ${roleLabels[s.role]}`.toLocaleLowerCase('vi').includes(q)
    );
  }, [query, staffList]);

  return (
    <main className="page-content feature-content">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Phân hệ Quản trị</span>
          <h1>Quản lý nhân viên</h1>
          <p>FR-13 · Tài khoản, vai trò và trạng thái nhân viên</p>
        </div>
        <button className="button-primary" type="button" onClick={() => setEditing('new')}>
          <i className="icon fa-solid fa-plus" aria-hidden="true" />
          Thêm nhân viên
        </button>
      </div>
      <p className="feature-note">
        Mật khẩu và PIN được băm an toàn ở backend; bỏ trống mật khẩu khi sửa nếu giữ nguyên. Hệ
        thống chặn tự khóa chính mình và bảo vệ Chủ quán đang hoạt động cuối cùng.
      </p>

      <section className="panel feature-panel">
        <header className="panel-header">
          <div>
            <h2 className="panel-title">Danh sách nhân viên</h2>
            <div className="panel-subtitle">
              {loading ? 'Đang tải...' : `${visibleStaff.length} tài khoản`}
            </div>
          </div>
          <label className="search-box">
            <i className="icon fa-solid fa-magnifying-glass" aria-hidden="true" />
            <span className="sr-only">Tìm kiếm</span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên, email..."
            />
          </label>
        </header>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Họ tên</th>
                <th>Email</th>
                <th>Vai trò</th>
                <th>PIN duyệt</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {visibleStaff.map((staff) => (
                <tr key={staff.id}>
                  <td className="order-code">{staff.fullName}</td>
                  <td>{staff.email}</td>
                  <td>{roleLabels[staff.role]}</td>
                  <td>{staff.role === 'COUNTER' ? '—' : staff.hasPin ? 'Đã đặt' : 'Chưa đặt'}</td>
                  <td>
                    <span className={`status-pill${staff.active ? '' : ' danger'}`}>
                      {staff.active ? 'Hoạt động' : 'Đã khóa'}
                    </span>
                  </td>
                  <td>
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => setEditing(staff)}
                    >
                      Sửa
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && !visibleStaff.length && (
                <tr>
                  <td className="empty-state" colSpan={6}>
                    Không có nhân viên phù hợp.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {editing && (
        <StaffModal
          initial={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={async (msg) => {
            onToast(msg);
            setEditing(null);
            await loadStaff();
          }}
          onError={(msg) => onToast(msg)}
        />
      )}
    </main>
  );
}

function StaffModal({
  initial,
  onClose,
  onSaved,
  onError
}: {
  initial?: AdminStaff;
  onClose: () => void;
  onSaved: (msg: string) => Promise<void>;
  onError: (msg: string) => void;
}) {
  const [fullName, setFullName] = useState(initial?.fullName ?? '');
  const [email, setEmail] = useState(initial?.email ?? '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<BackendRole>(initial?.role ?? 'COUNTER');
  const [pin, setPin] = useState('');
  const [clearPin, setClearPin] = useState(false);
  const [active, setActive] = useState(initial?.active ?? true);
  const [saving, setSaving] = useState(false);

  const canHavePin = role !== 'COUNTER';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!initial && password.length < 6) {
      onError('Mật khẩu phải ít nhất 6 ký tự.');
      return;
    }
    if (initial && password && password.length < 6) {
      onError('Mật khẩu mới phải ít nhất 6 ký tự.');
      return;
    }
    if (canHavePin && pin.trim() && !/^\d{4,6}$/.test(pin.trim())) {
      onError('PIN duyệt phải gồm 4–6 chữ số.');
      return;
    }

    setSaving(true);
    try {
      if (!initial) {
        await adminApi.createStaff({
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          password,
          role,
          ...(canHavePin && pin.trim() ? { pin: pin.trim() } : {}),
          active
        });
        await onSaved('Đã tạo tài khoản nhân viên.');
      } else {
        await adminApi.updateStaff(initial.id, {
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          role,
          active,
          ...(password ? { password } : {}),
          ...(!canHavePin || clearPin
            ? { pin: null }
            : pin.trim()
              ? { pin: pin.trim() }
              : {})
        });
        await onSaved('Đã cập nhật thông tin nhân viên.');
      }
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Không thể lưu nhân viên.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={initial ? 'Cập nhật nhân viên' : 'Thêm nhân viên'} onClose={onClose}>
      <form onSubmit={(e) => { void handleSubmit(e); }}>
        <div className="modal-body feature-form">
          <label className="modal-field">
            <span>Họ tên</span>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              maxLength={100}
            />
          </label>
          <label className="modal-field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label className="modal-field">
            <span>{initial ? 'Mật khẩu mới (bỏ trống nếu giữ nguyên)' : 'Mật khẩu (≥ 6 ký tự)'}</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required={!initial}
              minLength={6}
            />
          </label>
          <label className="modal-field">
            <span>Vai trò</span>
            <select value={role} onChange={(e) => setRole(e.target.value as BackendRole)}>
              <option value="COUNTER">Nhân viên quầy</option>
              <option value="SHIFT_MANAGER">Quản lý ca</option>
              <option value="OWNER">Chủ quán</option>
            </select>
          </label>
          {canHavePin && (
            <>
              <label className="modal-field">
                <span>
                  {initial
                    ? 'PIN duyệt mới (4–6 số, bỏ trống nếu giữ nguyên)'
                    : 'PIN duyệt (4–6 số)'}
                </span>
                <input
                  type="password"
                  inputMode="numeric"
                  disabled={clearPin}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="VD: 1234"
                />
              </label>
              {initial?.hasPin && (
                <label className="checkbox-chip">
                  <input
                    type="checkbox"
                    checked={clearPin}
                    onChange={(e) => setClearPin(e.target.checked)}
                  />
                  <span>Xóa PIN hiện tại</span>
                </label>
              )}
            </>
          )}
          <label className="checkbox-chip">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />
            <span>Tài khoản đang hoạt động (bỏ tick để khóa)</span>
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
