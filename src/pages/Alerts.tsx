import { useSearchParams } from 'react-router-dom';
import Header from '../components/Header';
import AlertsPanel from '../components/well/AlertsPanel';
import { useStore } from '../lib/store';

/** All alerts, with a well filter. */
export default function Alerts() {
  const { state } = useStore();
  const [params, setParams] = useSearchParams();
  const well = Number(params.get('kuyu')) || undefined;
  const pick = (id?: number) => {
    const n = new URLSearchParams(params);
    if (id) n.set('kuyu', String(id)); else n.delete('kuyu');
    n.delete('alert');
    setParams(n, { replace: true });
  };
  return (
    <>
      <Header title="Uyarılar" />
      <div className="space-y-3 p-4 sm:p-6">
        <div role="group" aria-label="Kuyu" className="flex flex-wrap gap-2">
          {[undefined, ...state.baseWells.map((w) => w.id)].map((id) => (
            <button key={id ?? 'all'} type="button" aria-pressed={well === id} onClick={() => pick(id)}
              className={`btn !min-h-[40px] ${well === id ? '!border-ink !bg-ink !text-white' : ''}`}>{id ? `Kuyu ${id}` : 'Tümü'}</button>
          ))}
        </div>
        <AlertsPanel key={well ?? 'all'} wellId={well} />
      </div>
    </>
  );
}
