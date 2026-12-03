import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronDown, ChevronRight, Clock, FlaskConical, Sparkles, Undo2 } from 'lucide-react';
import InfoTip, { TIPS } from './InfoTip';
import { ACTIONS } from '../lib/actions';
import { fmtLimit, trFmt } from '../lib/twin';
import { effStatus, REJECT_REASONS, useStore, type AlertItem, type DecisionRec, type WorkOrder } from '../lib/store';
import { changedMetrics, noChangeText, recommend, type ActionOption } from '../lib/recommend';
import { alertTitle, cap, decisionStatus, PRIORITY, startedText } from '../lib/labels';
import { wellPath } from '../lib/routes';
import { SEVERITY_STYLE } from '../lib/mockData';

const STEPS = ['Sistem önerir', 'Operatör onaylar', 'Pompa uygular', 'Sistem doğrular'] as const;
const hhmm = (ms: number) => new Date(ms).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
const k = (n: string) => n.replace('Kuyu ', 'K');

/** Which of the 4 steps is current (1-based); 5 = everything finished. `stopped`: rejected or snoozed. */
function currentStep(d: DecisionRec | undefined, open: boolean, now: number, wo?: WorkOrder): { step: number; stopped: boolean } {
  if (open || !d) return { step: 2, stopped: false };
  if (d.kind === 'red' || d.kind === 'ertele') return { step: 1, stopped: true };
  if (!d.chosen || d.chosen.pumps.length === 0) return { step: 5, stopped: false };
  if (d.kind === 'manuel') return { step: !wo?.doneMs ? 3 : d.verification ? 5 : 4, stopped: false };
  if (d.replyAtMs && now < d.replyAtMs) return { step: 3, stopped: false };
  return { step: d.verification ? 5 : 4, stopped: false };
}

function Stepper({ step, stopped }: { step: number; stopped: boolean }) {
  return (
    <ol className="flex items-center gap-2 overflow-x-auto whitespace-nowrap text-xs font-medium" aria-label="Süreç adımları">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const done = !stopped ? n < step : n === 1;
        const cur = !stopped && n === step;
        return (
          <li key={label} className={`flex items-center gap-2 ${n < 4 ? 'flex-1' : ''}`} aria-current={cur ? 'step' : undefined}>
            <span className={`flex items-center gap-1 rounded-full px-2 py-1 ${cur ? 'bg-ink text-white' : done ? 'bg-[#E7F6EC] text-[#15803D]' : 'bg-gray-100 text-gray-500'}`}>
              {done ? <Check size={12} aria-hidden="true" /> : <b>{n}</b>}{label}
            </span>
            {n < 4 && <span className={`h-px min-w-2 flex-1 ${done ? 'bg-[#16A34A]' : 'bg-line'}`} aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

function Column({ title, badge, children }: { title: string; badge?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl bg-bg p-3">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-muted">{title}</h3>
        {badge}
      </div>
      <div className="mt-2 text-sm leading-snug">{children}</div>
    </section>
  );
}

// Decorative star on the explanation column. The text itself is a prepared template today.
const AI_STAR = (
  <span className="text-[#7C3AED]">
    <Sparkles size={15} aria-hidden="true" />
  </span>
);

/** Only the numbers that change; one sentence when the action leaves the water as it is. */
export function WhatHappens({ option, wellName }: { option: ActionOption; wellName: string }) {
  const rows = changedMetrics(option.before, option.after);
  if (rows.length === 0) return <p>{noChangeText(option.action, wellName)}</p>;
  return (
    <ul className="space-y-1">
      {rows.map((r) => (
        <li key={r.label}><span className="text-muted">{r.label}</span> <span className="whitespace-nowrap"><b>{r.before} → {r.after}</b></span></li>
      ))}
    </ul>
  );
}

function Progress({ d, wo, now }: { d: DecisionRec; wo?: WorkOrder; now: number }) {
  const { markWorkDone } = useStore();
  const opt = d.chosen;
  if (!opt || opt.pumps.length === 0) return null;
  const manual = d.kind === 'manuel';
  const applied = manual ? !!wo?.doneMs : !!d.replyAtMs && now >= d.replyAtMs;
  const v = d.verification;
  const Item = ({ ok, children }: { ok: boolean; children: ReactNode }) => (
    <li className="flex items-start gap-1.5">
      {ok ? <Check size={15} className="mt-0.5 shrink-0 text-[#16A34A]" aria-hidden="true" /> : <Clock size={15} className="mt-0.5 shrink-0 text-[#9A5B00]" aria-hidden="true" />}
      <span>{children}</span>
    </li>
  );
  return (
    <ul className="space-y-1 text-sm" aria-live="polite">
      {manual ? (
        <>
          <Item ok>İş emri: <b>{wo?.text}</b></Item>
          <li>
            <label className="flex items-center gap-2 font-medium">
              <input type="checkbox" className="h-5 w-5" checked={!!wo?.doneMs} disabled={!wo || !!wo.doneMs} onChange={() => wo && markWorkDone(wo.id)} />
              Yapıldı
            </label>
          </li>
        </>
      ) : (
        <>
          <Item ok>Komut gönderildi: {opt.pumps.map((p) => `${k(p.name)} %${p.from}→%${p.to}`).join(', ')} (Modbus, sanal)</Item>
          <Item ok={applied}>{applied ? 'Pompalar yanıt verdi' : 'Pompaların yanıtı bekleniyor'}</Item>
        </>
      )}
      {applied && (v
        ? <Item ok><b className={v.ok ? 'text-[#15803D]' : 'text-[#C62828]'}>{v.ok ? 'Hedefe ulaşıldı' : 'Hedefe ulaşılamadı — numune önerilir'}: şebeke bor {v.boron == null ? '—' : trFmt(v.boron)} mg/l (sınır {fmtLimit(v.limit)})</b></Item>
        : <Item ok={false}>Doğrulanıyor…</Item>)}
    </ul>
  );
}

/** The recommendation card: one-line stepper, three columns, one row of buttons. */
export default function ActionCard({ alert }: { alert: AlertItem }) {
  const { state, approve, applyAlternative, applyManual, reject, snooze, undo } = useStore();
  const [picking, setPicking] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState(false);
  const open = effStatus(alert, Date.now()) === 'acik';
  const d = alert.decision;
  const rec = open ? recommend(alert, state.wells, state.ctx) : d?.snapshot ?? recommend(alert, state.wells, state.ctx);
  const shown: ActionOption = !open && d?.chosen ? d.chosen : rec.primary;
  const meta = ACTIONS[shown.action];
  const Icon = meta.icon;
  const wellName = state.wells.find((w) => w.id === alert.wellId)?.name ?? `Kuyu ${alert.wellId}`;
  const alt = rec.alternative;
  const wo = state.workOrders.find((w) => w.id === d?.workOrderId);
  const { step, stopped } = currentStep(d, open, state.now, wo);
  const sendsPumps = shown.pumps.length > 0;
  const status = !open && d ? decisionStatus(d, Date.now()) : null;
  const chip = 'chip bg-gray-100 text-gray-700';
  const howLine = !sendsPumps ? 'Pompa komutu gönderilmez.' : shown.manual ? 'Saha ekibi vanaları elle ayarlar.' : shown.detail;

  return (
    <section className="card min-w-0 p-5" aria-label={`Öneri ${alert.id}`}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-bold">
          <Link to={wellPath(alert.wellId)} className="hover:underline">{wellName}</Link> — {alertTitle(alert.title)}
        </h2>
        <span className="shrink-0 font-mono text-[11px] text-muted">{alert.id}</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className={`chip ${SEVERITY_STYLE[alert.severity]}`}>Öncelik: {PRIORITY[alert.severity]}</span><InfoTip text={TIPS.priority} />
        <span className={chip}>{cap(startedText(alert.startedHoursAgo))}</span>
        <span className={chip}>Tahmin güveni: {cap(rec.confidence)}</span><InfoTip text={TIPS.confidence} />
        <span className={chip}>{state.modeText} · sınır {fmtLimit(state.limit)} mg/l</span><InfoTip text={TIPS.limit} />
      </div>
      <div className="mt-3"><Stepper step={step} stopped={stopped} /></div>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Column title="Ne yapmalı?">
          <p className={`flex items-start gap-2 text-base font-bold ${meta.text}`}><Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />{shown.label}</p>
          <p className="mt-1 text-muted">{howLine}</p>
        </Column>
        <Column title="Neden?" badge={AI_STAR}><p>{rec.reason}</p></Column>
        <Column title="Ne olur?"><WhatHappens option={shown} wellName={wellName} /></Column>
      </div>

      {open && sendsPumps && shown.after.boron != null && shown.after.boron >= state.limit && (
        <p role="alert" className="mt-3 rounded-xl bg-[#FFF1DF] px-3 py-2 text-sm font-medium text-[#9A5B00]">
          Bu eylem tek başına yetmiyor: şebeke boru {trFmt(shown.after.boron)} mg/l ile sınırın ({fmtLimit(state.limit)}) üstünde kalır. Diğer kuyuların uyarılarına da bakın ve numune isteyin.
        </p>
      )}

      <button type="button" className="mt-2 flex items-center gap-1 text-sm font-medium text-brand" aria-expanded={details} onClick={() => setDetails((v) => !v)}>
        {details ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}{details ? 'Detayları gizle' : 'Detayları göster'}
      </button>
      {details && (
        <div className="mt-1 space-y-1 rounded-xl border border-line p-3 text-sm">
          <p>{rec.why}</p>
          {sendsPumps && !shown.manual && <p className="text-muted">Komut akıllı pompa kontrolörüne (Modbus/SCADA) gider; pompalar hızlarını kendisi ayarlar.</p>}
          {sendsPumps && shown.manual && <p className="text-muted">{shown.pumps.filter((p) => !p.connected).map((p) => p.name).join(', ')} akıllı pompa kontrolörüne bağlı değil; yalnızca iş emri verilebilir.</p>}
          {open && alt && <p><b>Alternatif:</b> {alt.label}. {changedMetrics(alt.before, alt.after).map((m) => `${m.label} ${m.before} → ${m.after}`).join(' · ') || noChangeText(alt.action, wellName)}</p>}
          {d?.modbus?.map((m) => <p key={m} className="font-mono text-xs">{m}</p>)}
        </div>
      )}

      <div className="mt-3 border-t border-line pt-3" aria-live="polite">
        {open ? (
          picking ? (
            <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (reason.trim()) { reject(alert.id, reason.trim()); setPicking(false); setReason(''); } }}>
              <input aria-label="Reddetme nedeni" autoFocus maxLength={120} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Kısa neden yazın" className="btn min-w-[180px] flex-1 justify-start" />
              {REJECT_REASONS.map((r) => <button key={r} type="button" className="chip bg-white text-ink ring-1 ring-line" onClick={() => setReason(r)}>{r}</button>)}
              <button type="submit" className="btn btn-dark" disabled={!reason.trim()}>Reddet</button>
              <button type="button" className="text-sm text-muted underline" onClick={() => setPicking(false)}>Vazgeç</button>
            </form>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {sendsPumps && !shown.manual && <button type="button" className="btn btn-dark" onClick={() => approve(alert.id)}>Pompaya gönder</button>}
              {sendsPumps && <button type="button" className={`btn ${shown.manual ? 'btn-dark' : ''}`} onClick={() => applyManual(alert.id, 'primary')}>İş emri oluştur</button>}
              {!sendsPumps && <button type="button" className="btn btn-dark" onClick={() => approve(alert.id)}>Onayla</button>}
              {alt && <button type="button" className="btn" title={alt.label} onClick={() => (alt.manual ? applyManual(alert.id, 'alternative') : applyAlternative(alert.id))}>Alternatifi uygula</button>}
              <Link className="btn" to={`${wellPath(alert.wellId, 'dijital-ikiz')}?alert=${alert.id}`}><FlaskConical size={15} aria-hidden="true" />Dijital ikizde dene</Link>
              <button type="button" className="btn" onClick={() => setPicking(true)}>Reddet</button>
              <button type="button" className="btn" onClick={() => snooze(alert.id)}>Ertele (1 saat)</button>
            </div>
          )
        ) : d && status && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className={`chip ${d.kind === 'red' || d.kind === 'ertele' ? 'bg-gray-100 text-gray-700' : 'bg-[#E7F6EC] text-[#15803D]'}`}>Durum: {status.status}</span>
              <span className="min-w-0 flex-1">{status.text}</span>
              {d.undo && <button type="button" className="btn !min-h-[36px]" onClick={() => undo(alert.id)}><Undo2 size={15} aria-hidden="true" />Geri al</button>}
            </div>
            <Progress d={d} wo={wo} now={state.now} />
          </div>
        )}
      </div>
      <p className="mt-2 text-right text-xs text-muted">Son karar her zaman operatörde.</p>
    </section>
  );
}
