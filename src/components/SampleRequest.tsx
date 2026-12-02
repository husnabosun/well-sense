import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { FlaskConical } from 'lucide-react';
import Modal from './Modal';
import { LAB_REASONS, useStore } from '../lib/store';

/** The red "Numune iste" button (shown on every page) and its modal. */
export default function SampleRequest() {
  const { state, requestSample } = useStore();
  const { id } = useParams();
  const [open, setOpen] = useState(false);
  const [wellId, setWellId] = useState(1);
  const [reason, setReason] = useState<string>(LAB_REASONS[0]);
  const sampleable = state.wells.filter((w) => w.status !== 'bakimda');

  const show = () => {
    const fromPage = sampleable.find((w) => String(w.id) === id);
    setWellId(fromPage?.id ?? sampleable[0]?.id ?? 1);
    setReason(LAB_REASONS[0]);
    setOpen(true);
  };
  return (
    <>
      <button type="button" className="btn btn-red" onClick={show}><FlaskConical size={16} aria-hidden="true" />Numune iste</button>
      {open && (
        <Modal title="Numune iste" onClose={() => setOpen(false)}>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); requestSample(wellId, reason); setOpen(false); }}>
            <label className="block text-sm font-medium">Kuyu
              <select className="btn mt-1 w-full justify-start" value={wellId} onChange={(e) => setWellId(+e.target.value)}>
                {sampleable.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </label>
            <label className="block text-sm font-medium">Neden
              <select className="btn mt-1 w-full justify-start" value={reason} onChange={(e) => setReason(e.target.value)}>
                {LAB_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn" onClick={() => setOpen(false)}>Vazgeç</button>
              <button type="submit" className="btn btn-dark">Talep oluştur</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
