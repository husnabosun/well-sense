import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

export default function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:py-16" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`card w-full p-5 ${wide ? "max-w-2xl" : "max-w-md"}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" aria-label="Kapat" className="-m-2 p-2 text-muted hover:text-ink" onClick={onClose}><X size={18} aria-hidden="true" /></button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}
