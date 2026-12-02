import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import ActionChip from './ActionChip';
import SampleRequest from './SampleRequest';
import ModeSelector from './ModeSelector';
import ScenarioBanner from './ScenarioBanner';
import { openAlerts, useStore } from '../lib/store';
import { recommend } from '../lib/recommend';
import { SEVERITY_STYLE } from '../lib/mockData';

interface Props { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }

function BellMenu() {
  const { state } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const alerts = openAlerts(state);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button type="button" className="btn relative !px-3" aria-label={`Bildirimler, ${alerts.length} açık uyarı`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Bell size={18} aria-hidden="true" />
        {alerts.length > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-danger" />}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[min(360px,calc(100vw-32px))] rounded-2xl border border-line bg-white p-3 shadow-lg" role="menu">
          <div className="px-1 pb-2 text-sm font-bold">Son uyarılar</div>
          {alerts.length === 0 ? <p className="px-1 py-3 text-sm text-muted">Açık uyarı yok.</p> : (
            <ul className="space-y-2">
              {alerts.slice(0, 5).map((a) => (
                <li key={a.id}>
                  <Link to={`/uyarilar?tab=acik&alert=${a.id}`} onClick={() => setOpen(false)} className="block rounded-xl bg-bg p-3 hover:bg-gray-200/60">
                    <div className="flex items-center justify-between">
                      <span className={`chip ${SEVERITY_STYLE[a.severity]}`}>{a.severity}</span>
                      <span className="font-mono text-xs text-muted">{a.id}</span>
                    </div>
                    <div className="mt-1.5 text-sm font-medium">{state.wells.find((w) => w.id === a.wellId)?.name} · {a.title}</div>
                    <div className="mt-1.5"><ActionChip action={recommend(a, state.wells, state.ctx).primary.action} /></div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link to="/uyarilar?tab=acik" onClick={() => setOpen(false)} className="mt-3 block rounded-xl px-1 py-2 text-center text-sm font-medium text-brand hover:underline">Tüm uyarıları gör</Link>
        </div>
      )}
    </div>
  );
}

export default function Header({ title, subtitle, actions }: Props) {
  const { reset } = useStore();
  return (
    <>
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-white px-4 py-4 sm:px-7">
      <div className="min-w-0">
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold leading-tight">{title}</h1>
        {subtitle && <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">{subtitle}</div>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ModeSelector />
        {actions}
        <SampleRequest />
        <BellMenu />
        <button type="button" className="px-1 text-xs text-muted underline hover:text-ink" onClick={reset}>Demoyu sıfırla</button>
      </div>
    </header>
    <ScenarioBanner />
    </>
  );
}
