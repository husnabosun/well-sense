import { useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import ActionModal from './ActionModal';
import { ACTIONS } from '../lib/actions';
import { pendingActions, useStore } from '../lib/store';

/** Full-width bar under the header: red/amber when an action is pending, calm green otherwise. */
export default function ActionBar() {
  const { state } = useStore();
  const [reviewId, setReviewId] = useState<string | null>(null);
  const pending = pendingActions(state);
  const first = pending[0];
  const reviewed = reviewId ? state.alerts.find((a) => a.id === reviewId) : undefined;

  if (!first && !reviewed) return null;
  const bar = first
    ? (first.alert.severity === 'YÜKSEK' ? 'bg-[#FDECEC] text-[#C62828] border-[#F7C9C9]' : 'bg-[#FFF1DF] text-[#9A5B00] border-[#F5DDB8]')
    : 'bg-[#E7F6EC] text-[#15803D] border-[#BFE5CB]';
  const wellName = first ? state.wells.find((w) => w.id === first.alert.wellId)?.name : '';

  return (
    <>
      <div className={`mx-4 mt-4 flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-2 sm:mx-6 ${bar}`} role="status">
        {first ? <AlertTriangle size={20} aria-hidden="true" /> : <CheckCircle2 size={20} aria-hidden="true" />}
        <p className="min-w-0 flex-1 text-[15px] font-semibold">
          {first
            ? <>{pending.length} eylem bekliyor · {wellName}: {ACTIONS[first.rec.primary.action].label.split(' ve ')[0]} önerisi{pending.length > 1 && <span className="font-normal"> (+{pending.length - 1} diğer)</span>}</>
            : 'Bekleyen eylem yok'}
        </p>
        {first && <button type="button" className="btn btn-dark" onClick={() => setReviewId(first.alert.id)}>İncele</button>}
      </div>

      {reviewed && <ActionModal alert={reviewed} onClose={() => setReviewId(null)} />}
    </>
  );
}
