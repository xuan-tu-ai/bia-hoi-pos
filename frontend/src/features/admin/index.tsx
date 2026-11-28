import { AreasPage } from './areas/index.tsx';
import { HappyHoursPage } from './happy-hours/index.tsx';
import { KegsPage } from './kegs/index.tsx';
import { MenuPage } from './menu/index.tsx';
import { StaffPage } from './staff/index.tsx';

export function AdminPage({ view, onToast }: { view: string; onToast: (message: string) => void }) {
  if (view === 'menu') return <MenuPage onToast={onToast} />;
  if (view === 'areas') return <AreasPage onToast={onToast} />;
  if (view === 'staff') return <StaffPage onToast={onToast} />;
  if (view === 'kegs') return <KegsPage onToast={onToast} />;
  if (view === 'happyHours') return <HappyHoursPage onToast={onToast} />;
  return null;
}
