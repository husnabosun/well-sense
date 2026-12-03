import { useState } from 'react';
import { ArrowRight, X } from 'lucide-react';

const STEPS = [
  'Saha sensörleri ölçer',
  'WellSense boru tahmin eder ve kaynağını ayırır',
  'Operatöre ne yapacağını söyler; onaylanırsa pompalar uygular',
];

/** Collapsible 3-step "Nasıl çalışır?" strip on the overview. */
export default function HowItWorks() {
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" className="mx-4 mt-3 text-sm text-brand underline sm:mx-6" onClick={() => setOpen(true)}>Nasıl çalışır?</button>;
  const close = () => setOpen(false);
  return (
    <section className="mx-4 mt-4 rounded-2xl border border-line bg-white p-4 sm:mx-7" aria-label="Nasıl çalışır?">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-sm font-bold">Nasıl çalışır?</h2>
        <button type="button" aria-label="Kapat" className="-m-2 p-2 text-muted hover:text-ink" onClick={close}><X size={16} aria-hidden="true" /></button>
      </div>
      <ol className="mt-2 flex flex-col gap-2 text-sm md:flex-row md:items-center">
        {STEPS.map((t, i) => (
          <li key={t} className="flex items-center gap-2 md:flex-1">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">{i + 1}</span>
            <span>{t}</span>
            {i < STEPS.length - 1 && <ArrowRight size={16} className="ml-auto hidden shrink-0 text-muted md:block" aria-hidden="true" />}
          </li>
        ))}
      </ol>
    </section>
  );
}
