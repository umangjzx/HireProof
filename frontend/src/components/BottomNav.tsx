import { BookOpen, Building2, ShieldCheck } from 'lucide-react';
import type { AppTab } from './Header';

const TABS = [
  { id: 'scanner', label: 'Scan', icon: ShieldCheck },
  { id: 'portal', label: 'Staff', icon: Building2 },
  { id: 'guide', label: 'Help', icon: BookOpen },
] as const;

/** Phone navigation, within thumb reach. Larger screens use the header. */
export function BottomNav({
  activeTab,
  onTabChange,
}: {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
}) {
  return (
    <nav
      aria-label="Phone navigation"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:hidden"
    >
      {TABS.map(({ id, label, icon: Icon }) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => {
              onTabChange(id);
              window.scrollTo(0, 0);
            }}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-semibold ${
              active ? 'text-indigo-700' : 'text-slate-600'
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
            {label}
          </button>
        );
      })}
    </nav>
  );
}
