import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Droplet } from 'lucide-react';
import { MODES, type ModeKind } from '../config/constants';
import { fmtLimit } from '../lib/twin';
import { useStore } from '../lib/store';
import InfoTip, { TIPS } from './InfoTip';

const DOT = { normal: 'bg-[#E7F6EC] text-[#15803D]', warn: 'bg-[#FFF1DF] text-[#9A5B00]', crit: 'bg-[#FDECEC] text-[#C62828]', off: 'bg-gray-100 text-gray-500' };

/** One header button showing the current use and limit; the panel with choices and their effect opens on demand. */
export default function ModeSelector() {
  const { state, setMode } = useStore();
  const { mode, limit, wells } = state;
  const def = MODES[mode.kind];
  const bandOf = (w: (typeof wells)[number]) => (w.suspended || w.status === 'durduruldu' || w.status === 'bakimda' ? 'off' : w.band);
  const over = wells.filter((w) => bandOf(w) === 'crit');
  const names = over.map((w) => w.name.replace('Kuyu ', '')).join(', ');
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  const current = def.options.find((o) => o.key === mode.option) ?? def.options[0];
  return (
    <div className="relative print:hidden" ref={ref}>
      <button type="button" className="btn" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((o) => !o)}>
        <Droplet size={16} className="text-brand" aria-hidden="true" />
        <span>{def.label} · {current.label}</span>
        <span className="text-muted">{fmtLimit(limit)} mg/l</span>
        <ChevronDown size={14} className={open ? 'rotate-180' : ''} aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[min(380px,calc(100vw-32px))] rounded-2xl border border-line bg-white p-4 text-sm shadow-lg" role="dialog" aria-label="Su kalitesi modu">
          <div className="font-semibold">Su ne için kullanılacak?</div>
          <div className="mt-2 grid grid-cols-2 rounded-xl bg-bg p-1">
            {(Object.keys(MODES) as ModeKind[]).map((k) => (
              <button key={k} type="button" aria-pressed={mode.kind === k}
                onClick={() => mode.kind !== k && setMode({ kind: k, option: MODES[k].defaultOption })}
                className={`min-h-[36px] rounded-lg font-medium ${mode.kind === k ? 'bg-ink text-white' : 'hover:bg-white'}`}>{MODES[k].label}</button>
            ))}
          </div>
          <div className="mt-3 text-muted">{def.selectLabel}</div>
          <div className="mt-1 grid grid-cols-2 gap-2" role="group" aria-label={def.selectLabel}>
            {def.options.map((o) => (
              <button key={o.key} type="button" aria-pressed={mode.option === o.key} onClick={() => setMode({ kind: mode.kind, option: o.key })}
                className={`flex min-h-[40px] items-center justify-between rounded-lg border px-3 ${mode.option === o.key ? 'border-brand bg-brand font-semibold text-white' : 'border-line hover:bg-gray-50'}`}>
                <span>{o.label}</span><span className="text-xs opacity-80">{fmtLimit(o.limit)} mg/l</span>
              </button>
            ))}
          </div>
          <div className="mt-3 border-t border-line pt-3" aria-live="polite">
            <div>Bor sınırı <b>{fmtLimit(limit)} mg/l</b><InfoTip text={TIPS.limit} /></div>
            <div className="mt-2 flex flex-wrap gap-1">
              {wells.map((w) => <span key={w.id} className={`rounded-md px-2 py-1 text-xs font-semibold ${DOT[bandOf(w)]}`}>{w.name}</span>)}
            </div>
            <p className={`mt-2 font-medium ${over.length ? 'text-[#C62828]' : 'text-[#15803D]'}`}>
              {over.length ? `Kuyu ${names} sınırın üstünde → öneri: ${mode.kind === 'icme' ? 'kuyuyu durdur' : 'temiz suyla karıştır'}` : 'Tüm kuyular sınırın altında'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
