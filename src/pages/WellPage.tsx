import { useEffect } from 'react';
import { Link, NavLink, useLocation, useNavigate, useParams } from 'react-router-dom';
import Header from '../components/Header';
import AlertsPanel from '../components/well/AlertsPanel';
import LabPanel from '../components/well/LabPanel';
import LedgerPanel from '../components/well/LedgerPanel';
import TwinPanel from '../components/well/TwinPanel';
import WellSummary from '../components/well/WellSummary';
import { STATUS_LABEL, STATUS_STYLE } from '../lib/mockData';
import { rememberWell, switchWellPath, tabOf, WELL_TABS, wellPath } from '../lib/routes';
import { useStore } from '../lib/store';

export default function WellPage() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { state } = useStore();
  const well = state.wells.find((w) => String(w.id) === id);
  const tab = tabOf(pathname);
  useEffect(() => { if (well) rememberWell(well.id); }, [well]);

  if (!well) return <div className="p-7"><div className="card p-6">Kuyu bulunamadı. <Link className="text-brand underline" to="/kuyular">Kuyulara dön</Link></div></div>;

  return (
    <>
      <div className="print:hidden">
        <Header title={<>{well.name} <span className={`chip ${STATUS_STYLE[well.status]}`}>Durum: {STATUS_LABEL[well.status]}</span></>} subtitle={well.location} />
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-white px-4 py-2 sm:px-6">
          <nav aria-label="Kuyu sekmeleri" className="flex flex-wrap gap-1">
            {WELL_TABS.map((t) => (
              <NavLink key={t.slug} to={wellPath(well.id, t.slug)} end
                className={`flex min-h-[36px] items-center rounded-lg px-3 text-sm font-medium ${t.slug === tab ? 'bg-ink text-white' : 'hover:bg-gray-100'}`}>{t.label}</NavLink>
            ))}
          </nav>
          <div role="group" aria-label="Kuyu seç" className="flex rounded-xl bg-bg p-1">
            {state.baseWells.map((w) => (
              <button key={w.id} type="button" aria-pressed={w.id === well.id} onClick={() => navigate(switchWellPath(pathname, w.id))}
                className={`min-h-[32px] rounded-lg px-3 text-sm font-medium ${w.id === well.id ? 'bg-ink text-white' : 'hover:bg-white'}`}>{w.name}</button>
            ))}
          </div>
        </div>
      </div>
      <div className="p-4 sm:px-6" key={`${well.id}-${tab}`}>
        {tab === '' && <WellSummary wellId={well.id} />}
        {tab === 'uyarilar' && <AlertsPanel wellId={well.id} />}
        {tab === 'dijital-ikiz' && <div className="-m-4 sm:-mx-6"><TwinPanel wellId={well.id} /></div>}
        {tab === 'laboratuvar' && <div className="-m-4 sm:-mx-6"><LabPanel wellId={well.id} /></div>}
        {tab === 'kayit-defteri' && <div className="-m-4 sm:-mx-6"><LedgerPanel wellId={well.id} /></div>}
      </div>
    </>
  );
}
