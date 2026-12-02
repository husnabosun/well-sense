import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import RecommendationCard from './RecommendationCard';
import { ACTIONS } from '../lib/actions';
import { pendingActions, useStore } from '../lib/store';

/** Full-width bar under the header: red/amber when an action is pending, calm green otherwise. */
export default function ActionBar() {
  const { state } = useStore();
  const [reviewId, setReviewId] = useState<string | null>(null);
  const pending = pendingActions(state);
  const first = pending[0];
  const reviewed = reviewId ? state.alerts.find((a) => a.id === reviewId) : undefined;

  useEffect(() => {
    if (!reviewId) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setReviewId(null); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [reviewId]);

  const bar = first
    ? (first.alert.severity === 'YÜKSEK' ? 'bg-[#FDECEC] text-[#C62828] border-[#F7C9C9]' : 'bg-[#FFF1DF] text-[#9A5B00] border-[#F5DDB8]')
    : 'bg-[#E7F6EC] text-[#15803D] border-[#BFE5CB]';
  const wellName = first ? state.wells.find((w) => w.id === first.alert.wellId)?.name : '';

  return (
    <>
      <div className={`flex flex-wrap items-center gap-3 border-b px-4 py-3 sm:px-7 ${bar}`} role="status">
        {first ? <AlertTriangle size={20} aria-hidden="true" /> : <CheckCircle2 size={20} aria-hidden="true" />}
        <p className="min-w-0 flex-1 text-[15px] font-semibold">
          {first
            ? <>{pending.length} eylem bekliyor · {wellName}: {ACTIONS[first.rec.primary.action].label.split(' ve ')[0]} önerisi{pending.length > 1 && <span className="font-normal"> (+{pending.length - 1} diğer)</span>}</>
            : 'Bekleyen eylem yok'}
        </p>
        {first && <button type="button" className="btn btn-dark" onClick={() => setReviewId(first.alert.id)}>İncele</button>}
      </div>

      {reviewed && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:py-10" onMouseDown={(e) => { if (e.target === e.currentTarget) setReviewId(null); }}>
          <div className="w-full max-w-xl" role="dialog" aria-modal="true" aria-label="Öneriyi incele">
            <div className="mb-2 flex justify-end">
              <button type="button" className="btn" onClick={() => setReviewId(null)}><X size={16} aria-hidden="true" />Kapat</button>
            </div>
            <RecommendationCard alert={reviewed} />
          </div>
        </div>
      )}
    </>
  );
}
