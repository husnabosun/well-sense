import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import Header from '../components/Header';
import ActionChip from '../components/ActionChip';
import RecommendationCard from '../components/RecommendationCard';
import { SEVERITY_STYLE, type Severity } from '../lib/mockData';
import { effStatus, sortAlerts, useStore, type AlertStatus } from '../lib/store';
import { agoText, recommend } from '../lib/recommend';

const TABS: { key: AlertStatus; param: string; label: string }[] = [
  { key: 'acik', param: 'acik', label: 'Açık' },
  { key: 'uygulandi', param: 'uygulandi', label: 'Uygulandı' },
  { key: 'reddedildi', param: 'reddedildi', label: 'Reddedildi' },
  { key: 'ertelendi', param: 'ertelendi', label: 'Ertelendi' },
];

export default function Alerts() {
  const { state } = useStore();
  const [params, setParams] = useSearchParams();
  const now = Date.now();
  const tab = TABS.find((t) => t.param === params.get('tab')) ?? TABS[0];
  const sev = params.get('onem') ?? '';
  const wellF = params.get('kuyu') ?? '';

  const set = (k: string, v: string) => {
    const n = new URLSearchParams(params);
    if (v) n.set(k, v); else n.delete(k);
    if (k !== 'alert') n.delete('alert');
    setParams(n, { replace: true });
  };

  const byTab = (s: AlertStatus) => state.alerts.filter((a) => effStatus(a, now) === s);
  const list = byTab(tab.key)
    .filter((a) => (!sev || a.severity === sev) && (!wellF || String(a.wellId) === wellF))
    .sort(sortAlerts);
  // The selected alert stays on screen after a decision (even though it leaves this tab's list),
  // so the operator sees the result state. The first alert is pinned in the URL so it is not replaced.
  const selected = state.alerts.find((a) => a.id === params.get('alert')) ?? list[0];
  useEffect(() => {
    if (!params.get('alert') && list[0]) {
      const n = new URLSearchParams(params);
      n.set('alert', list[0].id);
      setParams(n, { replace: true });
    }
  });

  return (
    <>
      <Header title="Uyarılar" subtitle="Açık uyarıları ve her biri için sistemin önerisini görür; onaylayabilir, değiştirebilir, reddedebilir ya da erteleyebilirsiniz." />
      <div className="space-y-4 p-4 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" aria-label="Uyarı durumu" className="flex flex-wrap gap-1 rounded-2xl bg-white p-1 shadow-card">
            {TABS.map((t) => (
              <button key={t.key} type="button" role="tab" aria-selected={t.key === tab.key}
                onClick={() => set('tab', t.param)}
                className={`min-h-[44px] rounded-xl px-4 text-sm font-medium ${t.key === tab.key ? 'bg-ink text-white' : 'hover:bg-gray-100'}`}>
                {t.label} <span className={`ml-1 rounded-full px-2 text-xs ${t.key === tab.key ? 'bg-white text-ink' : 'bg-gray-100 text-gray-600'}`}>{byTab(t.key).length}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="sr-only" htmlFor="f-sev">Önem</label>
            <select id="f-sev" className="btn" value={sev} onChange={(e) => set('onem', e.target.value)}>
              <option value="">Tüm önem düzeyleri</option>
              {(['YÜKSEK', 'ORTA', 'BİLGİ'] as Severity[]).map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <label className="sr-only" htmlFor="f-well">Kuyu</label>
            <select id="f-well" className="btn" value={wellF} onChange={(e) => set('kuyu', e.target.value)}>
              <option value="">Tüm kuyular</option>
              {state.wells.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </div>
        </div>

        {!selected ? (
          <div className="card p-6 text-sm text-muted">Bu görünümde uyarı yok. Uyarılar, sensör değerleri bir kuyuda bor riskine işaret ettiğinde kendiliğinden açılır; denemek için Dijital ikiz sayfasından bir senaryo başlatın.</div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[minmax(280px,380px)_1fr]">
            <ul className="space-y-3" aria-label="Uyarı listesi">
              {list.length === 0 && <li className="rounded-2xl bg-white/70 p-4 text-sm text-muted">Bu sekmede başka uyarı yok.</li>}
              {list.map((a) => {
                const act = a.decision?.action ?? recommend(a, state.wells, state.ctx).primary.action;
                const on = a.id === selected.id;
                return (
                  <li key={a.id}>
                    <button type="button" onClick={() => set('alert', a.id)} aria-current={on}
                      className={`block w-full rounded-2xl border p-4 text-left ${on ? 'border-ink bg-white shadow-card' : 'border-transparent bg-white/70 hover:bg-white'}`}>
                      <div className="flex items-center justify-between">
                        <span className={`chip ${SEVERITY_STYLE[a.severity]}`}>{a.severity}</span>
                        <span className="font-mono text-xs text-muted">{a.id}</span>
                      </div>
                      <div className="mt-2 text-[15px] font-medium">{state.wells.find((w) => w.id === a.wellId)?.name} · {a.title}</div>
                      <div className="mt-2"><ActionChip action={act} /></div>
                      <div className="mt-2 text-xs text-muted">{agoText(a.startedHoursAgo)}{a.decision ? ` · ${a.decision.at}` : ''}</div>
                    </button>
                  </li>
                );
              })}
            </ul>
            <div><RecommendationCard key={selected.id} alert={selected} /></div>
          </div>
        )}
      </div>
    </>
  );
}
