import { Undo2 } from 'lucide-react';
import { SEVERITY_STYLE, type Alert } from '../lib/mockData';
import { useDecisions } from '../lib/decisionLog';

/** Full alert card with Onayla / Reddet / Geri al. Decisions go to the decision log. */
export default function AlertCard({ alert }: { alert: Alert }) {
  const { decisions, decide, undo } = useDecisions();
  const d = decisions[alert.id];
  const entry = { alertId: alert.id, wellId: alert.wellId, title: `Kuyu ${alert.wellId} · ${alert.title}` };
  return (
    <section className="card flex h-full flex-col p-5" aria-label={`Uyarı ${alert.id}`}>
      <div className="flex items-center justify-between">
        <span className={`chip ${SEVERITY_STYLE[alert.severity]}`}>{alert.severity}</span>
        <span className="font-mono text-xs text-muted">{alert.id}</span>
      </div>
      <h2 className="mt-3 text-lg font-bold">Bor sınırı aşılmış olabilir</h2>
      <p className="mt-3 text-sm leading-relaxed"><b>Neden:</b> {alert.reason}</p>
      <p className="mt-3 text-sm leading-relaxed"><b>Öneri:</b> {alert.advice}</p>
      <div className="mt-4" aria-live="polite">
        {d ? (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-bg px-3 py-2 text-sm">
            <span><b>{d}</b> · karar günlüğüne yazıldı</span>
            <button type="button" className="btn !min-h-[44px]" onClick={() => undo(alert.id)}><Undo2 size={16} aria-hidden="true" />Geri al</button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-dark" onClick={() => decide(entry, 'Onaylandı')}>Onayla</button>
            <button type="button" className="btn" onClick={() => decide(entry, 'Reddedildi')}>Reddet</button>
          </div>
        )}
      </div>
      <p className="mt-auto pt-4 text-xs text-muted">Son karar her zaman operatörde.</p>
    </section>
  );
}
