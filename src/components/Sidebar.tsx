import { NavLink } from 'react-router-dom';
import { AlertTriangle, FlaskConical, LayoutGrid, Layers, ScrollText, Activity, Settings, Search, Droplet, type LucideIcon } from 'lucide-react';
import { ALERTS } from '../lib/mockData';

type IconType = LucideIcon | ((p: { size?: number; 'aria-hidden'?: boolean | 'true' }) => JSX.Element);
interface Item { to: string; label: string; icon: IconType; end?: boolean; badge?: number; tone?: 'red' | 'amber' | 'gray' }

function WellIcon({ size = 18 }: { size?: number }) {
  // Simple well/pump glyph (lucide has no dedicated one).
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 3h8M12 3v6M9 9h6M10 9v12M14 9v12M9 21h6" />
    </svg>
  );
}

const quick: Item[] = [
  { to: '/uyarilar', label: 'Açık uyarılar', icon: AlertTriangle },
  { to: '/laboratuvar', label: 'Son numuneler', icon: FlaskConical },
];
const ops: Item[] = [
  { to: '/', label: 'Genel bakış', icon: LayoutGrid, end: true },
  { to: '/kuyular', label: 'Kuyular', icon: WellIcon, badge: 4, tone: 'gray' },
  { to: '/uyarilar', label: 'Uyarılar', icon: AlertTriangle, badge: ALERTS.filter((a) => a.severity === 'YÜKSEK').length, tone: 'red' },
  { to: '/ikiz', label: 'Dijital ikiz', icon: Layers },
  { to: '/laboratuvar', label: 'Laboratuvar', icon: FlaskConical, badge: 2, tone: 'amber' },
  { to: '/karar-gunlugu', label: 'Karar günlüğü', icon: ScrollText },
  { to: '/model', label: 'Model performansı', icon: Activity },
];

const badgeTone = { red: 'bg-[#FDECEC] text-[#C62828]', amber: 'bg-[#FFF1DF] text-[#9A5B00]', gray: 'bg-gray-100 text-gray-600' };

function NavItem({ it }: { it: Item }) {
  const Icon = it.icon as (p: { size?: number; 'aria-hidden'?: boolean | 'true' }) => JSX.Element;
  return (
    <NavLink
      to={it.to}
      end={it.end}
      className={({ isActive }) =>
        `flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[15px] ${
          isActive ? 'bg-ink font-semibold text-white' : 'text-ink hover:bg-gray-100'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon size={18} aria-hidden="true" />
          <span className="flex-1">{it.label}</span>
          {it.badge !== undefined && (
            <span className={`rounded-full px-2 text-xs ${isActive ? 'bg-white text-ink' : badgeTone[it.tone ?? 'gray']}`}>{it.badge}</span>
          )}
        </>
      )}
    </NavLink>
  );
}

export default function Sidebar() {
  return (
    <aside className="border-b border-line bg-white p-4 lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-[264px] lg:flex-col lg:border-b-0 lg:border-r lg:px-4 lg:py-5">
      <div className="flex items-center gap-3 border-b border-line pb-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand text-white"><Droplet size={20} aria-hidden="true" /></div>
        <span className="text-xl font-bold">WellSense</span>
        <span className="chip bg-[#E7F6EC] text-[#15803D]">Canlı</span>
      </div>
      <label className="mt-4 hidden items-center gap-2 rounded-xl bg-bg px-3 lg:flex">
        <Search size={16} className="text-muted" aria-hidden="true" />
        <input aria-label="Kuyu veya uyarı ara" placeholder="Kuyu veya uyarı ara…" className="min-h-[44px] w-full bg-transparent text-sm outline-none" />
      </label>
      <nav aria-label="Ana gezinme" className="mt-3 flex-1 overflow-y-auto">
        <p className="px-3 pb-1 pt-3 text-[11px] font-medium uppercase tracking-widest text-muted">Hızlı erişim</p>
        <div className="grid grid-cols-2 gap-1 lg:block lg:space-y-1">{quick.map((i) => <NavItem key={i.label} it={i} />)}</div>
        <p className="px-3 pb-1 pt-4 text-[11px] font-medium uppercase tracking-widest text-muted">Operasyon</p>
        <div className="grid grid-cols-2 gap-1 lg:block lg:space-y-1">{ops.map((i) => <NavItem key={i.label} it={i} />)}</div>
      </nav>
      <div className="mt-3 hidden border-t border-line pt-2 lg:block"><NavItem it={{ to: '/ayarlar', label: 'Ayarlar', icon: Settings }} /></div>
    </aside>
  );
}
