import { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { wellPath } from '../lib/routes';
import { AlertTriangle, LayoutGrid, Activity, Settings, ChevronDown, type LucideIcon } from 'lucide-react';
import { openAlerts, useStore } from '../lib/store';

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

const makeOps = (openCount: number): Item[] => [
  { to: '/genel-bakis', label: 'Genel bakış', icon: LayoutGrid },
  { to: '/kuyular', label: 'Kuyular', icon: WellIcon, tone: 'gray' },
  { to: '/uyarilar', label: 'Uyarılar', icon: AlertTriangle, badge: openCount, tone: 'red' },
  { to: '/model', label: 'Etki özeti', icon: Activity },
];

const badgeTone = { red: 'bg-[#FDECEC] text-[#C62828]', amber: 'bg-[#FFF1DF] text-[#9A5B00]', gray: 'bg-gray-100 text-gray-600' };

function NavItem({ it }: { it: Item }) {
  const onWell = useLocation().pathname.startsWith('/kuyu/') && it.to === '/kuyular';
  const Icon = it.icon as (p: { size?: number; 'aria-hidden'?: boolean | 'true' }) => JSX.Element;
  return (
    <NavLink
      to={it.to}
      end={it.end}
      className={({ isActive: active }) => { const isActive = active || onWell; return `flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[15px] ${
          isActive ? 'bg-ink font-semibold text-white' : 'text-ink hover:bg-gray-100'
        }`; }}
    >
      {({ isActive: active }) => { const isActive = active || onWell; return (
        <>
          <Icon size={18} aria-hidden="true" />
          <span className="flex-1">{it.label}</span>
          {it.badge !== undefined && (
            <span className={`rounded-full px-2 text-xs ${isActive ? 'bg-white text-ink' : badgeTone[it.tone ?? 'gray']}`}>{it.badge}</span>
          )}
        </>
      ); }}
    </NavLink>
  );
}

const STATUS_DOT: Record<string, string> = { guvenli: 'bg-[#16A34A]', izlenmeli: 'bg-warn', riskli: 'bg-danger', bakimda: 'bg-gray-400', durduruldu: 'bg-gray-400' };

/** "Kuyular" with a sub-menu: one entry per well, with its location and status. */
function WellsMenu({ item }: { item: Item }) {
  const { state } = useStore();
  const { pathname } = useLocation();
  const inside = pathname === '/kuyular' || pathname.startsWith('/kuyu/');
  const [toggled, setToggled] = useState<boolean | null>(null);
  const open = toggled ?? inside;
  return (
    <div className="col-span-2">
      <div className="flex items-center gap-1">
        <div className="flex-1"><NavItem it={{ ...item, badge: state.wells.length }} /></div>
        <button type="button" aria-label="Kuyu listesini aç/kapat" aria-expanded={open} onClick={() => setToggled(!open)} className="hidden h-11 w-9 items-center lg:flex justify-center rounded-xl hover:bg-gray-100">
          <ChevronDown size={16} className={open ? 'rotate-180' : ''} aria-hidden="true" />
        </button>
      </div>
      {open && (
        <ul className="ml-5 mt-1 hidden max-h-64 lg:block space-y-0.5 overflow-y-auto border-l border-line pl-2">
          {state.wells.map((w) => {
            const on = pathname === wellPath(w.id) || pathname.startsWith(`${wellPath(w.id)}/`);
            return (
              <li key={w.id}>
                <Link to={wellPath(w.id)} aria-current={on ? 'page' : undefined} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${on ? 'bg-gray-100 font-semibold' : 'hover:bg-gray-100'}`}>
                  <span className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT[w.status]}`} aria-hidden="true" />
                  <span className="min-w-0"><span className="block text-sm">{w.name}</span><span className="block truncate text-[11px] font-normal text-muted">{w.location}</span></span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function Sidebar() {
  const { state } = useStore();
  const ops = makeOps(openAlerts(state).length);
  return (
    <aside className="print:hidden border-b border-line bg-white p-4 lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-[264px] lg:flex-col lg:border-b-0 lg:border-r lg:px-4 lg:py-5">
      <div className="flex items-center gap-2 border-b border-line pb-4">
        <Link to="/" aria-label="Giriş sayfası" className="min-w-0"><img src="/brand/logo.jpg" alt="WellSense" className="h-10 w-auto" /></Link>
      </div>
      <nav aria-label="Ana gezinme" className="mt-3 flex-1 overflow-y-auto">
        <p className="px-3 pb-1 pt-4 text-[11px] font-medium uppercase tracking-widest text-muted">Operasyon</p>
        <div className="grid grid-cols-2 gap-1 lg:block lg:space-y-1">{ops.map((i) => (i.to === '/kuyular' ? <WellsMenu key={i.label} item={i} /> : <NavItem key={i.label} it={i} />))}</div>
      </nav>
      <div className="mt-3 hidden border-t border-line pt-2 lg:block"><NavItem it={{ to: '/ayarlar', label: 'Ayarlar', icon: Settings }} /></div>
    </aside>
  );
}
