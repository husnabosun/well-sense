import { useState } from 'react';
import { Plus } from 'lucide-react';
import Modal from './Modal';
import { useStore } from '../lib/store';

const num = (s: string) => { const n = Number(s.trim().replace(',', '.')); return s.trim() !== '' && Number.isFinite(n) ? n : null; };
const FIELDS = [
  ['ec', 'İletkenlik (µS/cm)', '900'], ['temp', 'Sıcaklık (°C)', '21'], ['boron', 'Son lab bor (mg/l)', '0,5'], ['flow', 'Debi (m³/sa)', '20'], ['capacity', 'Pompa kapasitesi (m³/sa)', '60'],
] as const;

/** Very simple "Kuyu ekle": location plus the last lab sample. */
export default function AddWell() {
  const { addWell } = useStore();
  const [open, setOpen] = useState(false);
  const [location, setLocation] = useState('');
  const [connected, setConnected] = useState(true);
  const [f, setF] = useState<Record<string, string>>({ ec: '', temp: '', boron: '', flow: '', capacity: '' });
  const v = Object.fromEntries(FIELDS.map(([k]) => [k, num(f[k])]));
  const valid = location.trim() !== '' && FIELDS.every(([k]) => v[k] != null && v[k]! > 0) && v.flow! <= v.capacity!;

  return (
    <>
      <button type="button" className="btn btn-dark" onClick={() => setOpen(true)}><Plus size={16} aria-hidden="true" />Kuyu ekle</button>
      {open && (
        <Modal title="Kuyu ekle" onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => {
            e.preventDefault();
            if (!valid) return;
            addWell({ location: location.trim(), ec: v.ec!, temp: v.temp!, boron: v.boron!, flow: v.flow!, capacity: v.capacity!, pumpConnected: connected });
            setOpen(false); setLocation(''); setF({ ec: '', temp: '', boron: '', flow: '', capacity: '' });
          }}>
            <label className="block text-sm font-medium">Konum
              <input autoFocus maxLength={60} className="btn mt-1 w-full justify-start" placeholder="örn. Alaşehir, Yeşilyurt" value={location} onChange={(e) => setLocation(e.target.value)} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              {FIELDS.map(([k, label, ph]) => (
                <label key={k} className="block text-sm font-medium">{label}
                  <input inputMode="decimal" className="btn mt-1 w-full justify-start" placeholder={`örn. ${ph}`} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
                </label>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={connected} onChange={(e) => setConnected(e.target.checked)} />Akıllı pompa kontrolörüne bağlı</label>
            <p className="text-xs text-muted">Bor tahmini bu laboratuvar sonucuna göre kalibre edilir. Debi, kapasiteden büyük olamaz.</p>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn" onClick={() => setOpen(false)}>Vazgeç</button>
              <button type="submit" className="btn btn-dark" disabled={!valid}>Ekle</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
