import { ACTIONS } from '../lib/actions';
import type { ActionKey } from '../lib/recommend';

interface Props { action: ActionKey; label?: string; applied?: boolean; className?: string }

/** The one place an action's icon + color are rendered as a chip. */
export default function ActionChip({ action, label, applied, className = '' }: Props) {
  const m = ACTIONS[action];
  const Icon = m.icon;
  return (
    <span className={`chip gap-1.5 ${m.chip} ${className}`} title={applied ? 'Uygulandı' : 'Önerilen eylem'}>
      <Icon size={13} aria-hidden="true" />
      {label ?? m.label}
      {applied && <span className="font-normal opacity-80">· uygulandı</span>}
    </span>
  );
}
