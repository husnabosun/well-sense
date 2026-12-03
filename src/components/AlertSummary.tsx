import ActionChip from './ActionChip';
import { alertTitle, cap, PRIORITY, startedText } from '../lib/labels';
import { SEVERITY_STYLE } from '../lib/mockData';
import type { ActionKey } from '../lib/recommend';
import type { AlertItem } from '../lib/store';

/** One alert in a list: plain title, priority, age, suggested action; the ID is small and grey. */
export default function AlertSummary({ alert, wellName, action }: { alert: AlertItem; wellName?: string; action: ActionKey }) {
  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-semibold">{wellName} — {alertTitle(alert.title)}</span>
        <span className="shrink-0 font-mono text-[11px] text-muted">{alert.id}</span>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        <span className={`chip ${SEVERITY_STYLE[alert.severity]}`}>Öncelik: {PRIORITY[alert.severity]}</span>
        <ActionChip action={action} />
        <span className="text-xs text-muted">{cap(startedText(alert.startedHoursAgo))}</span>
      </div>
    </>
  );
}
