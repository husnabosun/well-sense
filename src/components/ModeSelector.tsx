import { MODES, type ModeKind } from '../config/constants';
import { fmtLimit } from '../lib/twin';
import { useStore } from '../lib/store';
import InfoTip, { TIPS } from './InfoTip';

/** Global water-quality mode: İçme suyu (region) or Sulama (crop). The active limit drives the whole app. */
export default function ModeSelector() {
  const { state, setMode } = useStore();
  const { mode, limit } = state;
  const def = MODES[mode.kind];
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Su kalitesi modu">
      <div className="flex rounded-xl bg-bg p-1">
        {(Object.keys(MODES) as ModeKind[]).map((k) => (
          <button key={k} type="button" aria-pressed={mode.kind === k}
            onClick={() => mode.kind !== k && setMode({ kind: k, option: MODES[k].defaultOption })}
            className={`min-h-[36px] rounded-lg px-3 text-sm font-medium ${mode.kind === k ? 'bg-ink text-white' : 'text-ink hover:bg-white'}`}>
            {MODES[k].label}
          </button>
        ))}
      </div>
      <label className="sr-only" htmlFor="mode-option">{def.selectLabel}</label>
      <select id="mode-option" className="btn !min-h-[40px]" value={mode.option} onChange={(e) => setMode({ kind: mode.kind, option: e.target.value })}>
        {def.options.map((o) => <option key={o.key} value={o.key}>{o.label} {fmtLimit(o.limit)} mg/l</option>)}
      </select>
      <span className="chip bg-[#FDECEC] text-[#C62828]" title="Etkin sınır: tüm grafikleri, kuyu durumlarını ve önerileri belirler">Sınır: {fmtLimit(limit)} mg/l</span>
      <InfoTip text={TIPS.limit} />
    </div>
  );
}
