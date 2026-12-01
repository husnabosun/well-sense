import { Link } from 'react-router-dom';
import Header from '../components/Header';
import { SEVERITY_STYLE, STATUS_LABEL, STATUS_STYLE, WELLS } from '../lib/mockData';
import { useDecisions } from '../lib/decisionLog';
import { trFmt } from '../lib/twin';

export function WellsList() {
  return (
    <>
      <Header title="Kuyular" subtitle="Örnek veri" />
      <ul className="grid gap-4 p-4 sm:grid-cols-2 sm:p-7 xl:grid-cols-4">
        {WELLS.map((w) => (
          <li key={w.id}>
            <Link to={`/kuyular/${w.id}`} className="card block p-5 hover:bg-gray-50">
              <div className="flex items-center justify-between"><b>{w.name}</b><span className={`chip ${STATUS_STYLE[w.status]}`}>{STATUS_LABEL[w.status]}</span></div>
              <div className="mt-3 text-2xl font-bold">{w.boron == null ? '—' : trFmt(w.boron, 1)} <span className="text-sm font-medium text-muted">mg/l</span></div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export function DecisionLog() {
  const { log } = useDecisions();
  return (
    <>
      <Header title="Karar günlüğü" subtitle="Operatörün Onayla / Reddet kararları" />
      <div className="p-4 sm:p-7">
        {log.length === 0 ? (
          <div className="card p-6 text-sm text-muted">Henüz karar yok. Bir kuyu sayfasında uyarıyı onayladığında ya da reddettiğinde burada görünür.</div>
        ) : (
          <ul className="space-y-3">
            {log.map((e) => (
              <li key={e.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <span className="font-mono text-xs text-muted">{e.alertId}</span>
                  <div className="font-medium">{e.title}</div>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <span className={`chip ${e.decision === 'Onaylandı' ? SEVERITY_STYLE['BİLGİ'] : SEVERITY_STYLE.ORTA}`}>{e.decision}</span>
                  <span className="text-muted">{e.at}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

export function Placeholder({ title }: { title: string }) {
  return (
    <>
      <Header title={title} />
      <div className="p-4 sm:p-7"><div className="card p-6 text-sm text-muted">Bu sayfa demo kapsamında yok. Yalnızca Genel bakış, Kuyu detayı, Dijital ikiz ve Karar günlüğü çalışıyor.</div></div>
    </>
  );
}
