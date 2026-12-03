import { useEffect, useId, useRef, useState } from 'react';
import { Info } from 'lucide-react';

/** Plain-language explanations for the terms used across the app. */
export const TIPS = {
  boron: 'Bor doğrudan ölçülmüyor; iletkenlik ve sıcaklıktan, kuyunun son laboratuvar sonucuna göre kalibre edilerek hesaplanıyor.',
  range: 'Tahminin %90 güven aralığı.',
  mixing: 'Kuyu suyuna karışan sıcak, borlu yeraltı suyunun tahmini oranı.',
  source: 'Normal / Jeotermal karışım / Tuzlanma / Sensör şüpheli — iletkenlik ve sıcaklığın birlikte mi ayrı mı değiştiğine bakılarak belirlenir.',
  confidence: 'Sensörlerin birbiriyle ne kadar tutarlı olduğuna göre bor tahminine ne kadar güvenebileceğinizi gösterir.',
  priority: 'Ne kadar hızlı müdahale gerektiğini gösterir.',
  pump: 'Pompanın şu anki çalışma yüzdesi.',
  limit: 'Seçilen moda göre geçerli bor sınırı (içme suyu: bölge; sulama: ürün).',
} as const;

/** Small (i) button; the explanation opens on hover, focus or tap and closes with Esc. */
export default function InfoTip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown); };
  }, [open]);
  return (
    <span ref={ref} className="relative ml-1 inline-flex align-middle" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button type="button" aria-label="Açıklama" aria-describedby={open ? id : undefined} aria-expanded={open}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-muted hover:text-ink"
        onClick={() => setOpen((o) => !o)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}>
        <Info size={14} aria-hidden="true" />
      </button>
      {open && (
        <span id={id} role="tooltip" className="absolute left-1/2 top-full z-50 mt-1 w-60 -translate-x-1/2 rounded-xl bg-ink px-3 py-2 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-white shadow-lg">
          {text}
        </span>
      )}
    </span>
  );
}
