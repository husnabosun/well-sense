import { useEffect } from 'react';
import { X } from 'lucide-react';
import ActionCard from './ActionCard';
import type { AlertItem } from '../lib/store';

/** Wide dialog around the recommendation card. */
export default function ActionModal({ alert, onClose }: { alert: AlertItem; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 !mt-0 flex items-center justify-center overflow-y-auto bg-black/40 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="relative my-auto w-full max-w-[1040px]" role="dialog" aria-modal="true" aria-label="Öneriyi incele">
        <button type="button" aria-label="Kapat" className="btn absolute -top-3 right-0 !min-h-[32px] !px-2" onClick={onClose}><X size={16} aria-hidden="true" /></button>
        <ActionCard alert={alert} />
      </div>
    </div>
  );
}
