import { useEffect } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { useStore } from '../lib/store';

export default function Toaster() {
  const { state, dismissToast } = useStore();
  const t = state.toast;
  useEffect(() => {
    if (!t) return;
    const id = window.setTimeout(dismissToast, 5000);
    return () => window.clearTimeout(id);
  }, [t, dismissToast]);
  return (
    <div className="print:hidden pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex justify-center px-4" role="status" aria-live="polite">
      {t && (
        <div key={t.id} className="pointer-events-auto flex max-w-xl items-start gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-white shadow-lg">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[#4ADE80]" aria-hidden="true" />
          <span className="flex-1">{t.text}</span>
          <button type="button" aria-label="Kapat" className="-m-2 p-2 text-gray-300 hover:text-white" onClick={dismissToast}><X size={16} aria-hidden="true" /></button>
        </div>
      )}
    </div>
  );
}
