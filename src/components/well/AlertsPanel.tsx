import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import ActionCard from '../ActionCard';
import AlertSummary from '../AlertSummary';
import { PRIORITY } from '../../lib/labels';
import type { Severity } from '../../lib/mockData';
import { effStatus, sortAlerts, useStore, type AlertStatus } from '../../lib/store';
import { recommend } from '../../lib/recommend';

const TABS: { key: AlertStatus; label: string }[] = [
  { key: 'acik', label: 'Açık' }, { key: 'uygulandi', label: 'Uygulandı' }, { key: 'reddedildi', label: 'Reddedildi' }, { key: 'ertelendi', label: 'Ertelendi' },
];

/** Alert list + selected card. With `wellId`, only that well's alerts. */
export default function AlertsPanel({ wellId }: { wellId?: number }) {
  const { state } = useStore();
  const [params, setParams] = useSearchParams();
  const now = Date.now();
  const tab = TABS.find((t) => t.key === params.get('tab')) ?? TABS[0];
  const sev = params.get('onem') ?? '';

  const set = (key: string, v: string) => {
    const n = new URLSearchParams(params);
    if (v) n.set(key, v); else n.delete(key);
    if (key !== 'alert') n.delete('alert');
    setParams(n, { replace: true });
  };
  const mine = state.alerts.filter((a) => wellId == null || a.wellId === wellId);
  const byTab = (s: AlertStatus) => mine.filter((a) => effStatus(a, now) === s);
  const list = byTab(tab.key).filter((a) => !sev || a.severity === sev).sort(sortAlerts);
  // The selected alert stays on screen after a decision, so the operator sees the result.
  const selected = mine.find((a) => a.id === params.get('alert')) ?? list[0];
  useEffect(() => {
    if (!params.get('alert') && list[0]) {
      const n = new URLSearchParams(params);
      n.set('alert', list[0].id);
      setParams(n, { replace: true });
    }
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Uyarı durumu" className="flex flex-wrap gap-1 rounded-2xl bg-white p-1 shadow-card">
          {TABS.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={t.key === tab.key} onClick={() => set('tab', t.key)}
              className={`min-h-[40px] rounded-xl px-3 text-sm font-medium ${t.key === tab.key ? 'bg-ink text-white' : 'hover:bg-gray-100'}`}>
              {t.label} <span className={`ml-1 rounded-full px-2 text-xs ${t.key === tab.key ? 'bg-white text-ink' : 'bg-gray-100 text-gray-600'}`}>{byTab(t.key).length}</span>
            </button>
          ))}
        </div>
        <select aria-label="Öncelik" className="btn" value={sev} onChange={(e) => set('onem', e.target.value)}>
          <option value="">Tüm öncelikler</option>
          {(['YÜKSEK', 'ORTA', 'BİLGİ'] as Severity[]).map((s) => <option key={s} value={s}>Öncelik: {PRIORITY[s]}</option>)}
        </select>
      </div>
      {!selected ? (
        <div className="card p-6 text-sm text-muted">Bu görünümde uyarı yok.</div>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(240px,300px)_minmax(0,1fr)]">
          <ul className="space-y-2" aria-label="Uyarı listesi">
            {list.length === 0 && <li className="rounded-2xl bg-white/70 p-4 text-sm text-muted">Bu sekmede başka uyarı yok.</li>}
            {list.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => set('alert', a.id)} aria-current={a.id === selected.id}
                  className={`block w-full rounded-2xl border p-3 text-left ${a.id === selected.id ? 'border-ink bg-white shadow-card' : 'border-transparent bg-white/70 hover:bg-white'}`}>
                  <AlertSummary alert={a} wellName={state.wells.find((w) => w.id === a.wellId)?.name} action={a.decision?.action ?? recommend(a, state.wells, state.ctx).primary.action} />
                </button>
              </li>
            ))}
          </ul>
          <ActionCard key={selected.id} alert={selected} />
        </div>
      )}
    </div>
  );
}
