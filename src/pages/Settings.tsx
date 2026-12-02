import { MODES } from '../config/constants';
import Header from '../components/Header';
import { useStore } from '../lib/store';
import { fmtLimit } from '../lib/twin';

export default function Settings() {
  const { state, reset } = useStore();
  return (
    <>
      <Header title="Ayarlar" subtitle="Etkin bor sınırını görür ve demoyu başlangıç durumuna döndürebilirsiniz." />
      <div className="grid items-start gap-5 p-4 sm:p-7 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="text-lg font-bold">Etkin sınır</h2>
          <p className="mt-1 text-sm text-muted">Sınır, üstteki mod seçicisinden belirlenir; tüm grafikleri, kuyu durumlarını ve önerileri o yönetir.</p>
          <div className="mt-3 rounded-xl bg-bg p-3 text-sm">
            <b>{state.modeText}</b> · sınır <b>{fmtLimit(state.limit)} mg/l</b> · uyarı eşiği <b>{fmtLimit(state.limit * 0.8)} mg/l</b> (0,8 × sınır)
          </div>
          <ul className="mt-3 space-y-1 text-sm text-muted">
            {Object.values(MODES).map((m) => (
              <li key={m.label}><b className="text-ink">{m.label}:</b> {m.options.map((o) => `${o.label} ${fmtLimit(o.limit)}`).join(' · ')} mg/l</li>
            ))}
          </ul>
        </section>
        <section className="card p-5">
          <h2 className="text-lg font-bold">Demo</h2>
          <p className="mt-2 text-sm text-muted">Tüm kararları, uyarıları, olayları, kayıt defterini, numune isteklerini ve kuyu durumlarını başlangıç haline döndürür. Demoyu baştan prova etmek için kullan.</p>
          <button type="button" className="btn btn-dark mt-4" onClick={reset}>Demoyu sıfırla</button>
        </section>
      </div>
    </>
  );
}
