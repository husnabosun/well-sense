import { useState } from 'react';
import { Square } from 'lucide-react';
import { DEFAULT_EVENT_WELL, EVENT_PROFILES, type EventType } from '../config/constants';
import { useStore } from '../lib/store';

/** "Senaryo dene": triggers a demo scenario on a well so the operator sees how the system reacts. */
export default function ScenarioCard() {
  const { state, addEvent, clearEvents } = useStore();
  const [wellId, setWellId] = useState(DEFAULT_EVENT_WELL);
  const [hint, setHint] = useState<EventType | null>(null);
  const running = (t: EventType) => state.events.some((e) => e.wellId === wellId && e.type === t);
  const shown = hint ?? (Object.keys(EVENT_PROFILES) as EventType[]).find(running) ?? null;
  return (
    <section className="card p-4" aria-labelledby="sc-h">
      <div className="flex items-center justify-between gap-2">
        <h2 id="sc-h" className="text-lg font-bold">Senaryo dene</h2>
        <label className="flex items-center gap-2 text-sm font-medium"><span className="sr-only">Kuyu</span>
          <select className="btn !min-h-[36px] !px-2" aria-label="Kuyu" value={wellId} onChange={(e) => setWellId(+e.target.value)}>
            {state.baseWells.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
        </label>
      </div>
      <p className="mt-1 text-xs text-muted">Gerçekte bu durumları sensörler algılar. Burada bir durumu tetikleyip sistemin nasıl tepki verdiğini görebilirsiniz.</p>
      <ul className="mt-3 grid grid-cols-2 gap-2">
        {(Object.keys(EVENT_PROFILES) as EventType[]).map((t) => (
          <li key={t}>
            <button type="button" aria-pressed={running(t)} title={EVENT_PROFILES[t].hint} aria-describedby="sc-hint"
              onClick={() => addEvent(t, wellId)} onMouseEnter={() => setHint(t)} onMouseLeave={() => setHint(null)} onFocus={() => setHint(t)} onBlur={() => setHint(null)}
              className={`flex min-h-[44px] w-full items-center justify-center rounded-xl border px-2 text-sm font-semibold hover:bg-gray-50 ${running(t) ? 'border-ink bg-bg' : 'border-line bg-white'}`}>
              {EVENT_PROFILES[t].label}
            </button>
          </li>
        ))}
      </ul>
      <p id="sc-hint" className="mt-2 min-h-[32px] text-xs text-muted">{shown ? EVENT_PROFILES[shown].hint : 'Bir senaryonun üzerine gelin: ne olduğunu burada okuyun.'}</p>
      <button type="button" className="btn mt-1 w-full" disabled={state.events.length === 0} onClick={clearEvents}><Square size={14} aria-hidden="true" />Senaryoyu durdur</button>
    </section>
  );
}
