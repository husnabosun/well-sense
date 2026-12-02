import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Clock, Undo2, Wrench } from 'lucide-react';
import ActionChip from './ActionChip';
import InfoTip, { TIPS } from './InfoTip';
import { ACTIONS } from '../lib/actions';
import { SEVERITY_STYLE } from '../lib/mockData';
import { fmtLimit, trFmt } from '../lib/twin';
import { effStatus, REJECT_REASONS, useStore, type AlertItem, type DecisionRec, type WorkOrder } from '../lib/store';
import { agoText, recommend, type ActionOption, type NetState } from '../lib/recommend';

const STEPS = ['Sistem önerir', 'Operatör onaylar', 'Pompa uygular', 'Sistem doğrular'] as const;

const hhmm = (ms: number) => new Date(ms).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
const k = (n: string) => n.replace('Kuyu ', 'K');

/** Which of the 4 steps is current (1-based); 5 = everything finished. `stopped`: rejected or snoozed. */
function currentStep(d: DecisionRec | undefined, open: boolean, now: number, wo?: WorkOrder): { step: number; stopped: boolean } {
  if (open || !d) return { step: 2, stopped: false };
  if (d.kind === 'red' || d.kind === 'ertele') return { step: 1, stopped: true };
  if (!d.chosen || d.chosen.pumps.length === 0) return { step: 5, stopped: false }; // sample / watch / sensor: nothing for a pump to do
  if (d.kind === 'manuel') return { step: !wo?.doneMs ? 3 : d.verification ? 5 : 4, stopped: false };
  if (d.replyAtMs && now < d.replyAtMs) return { step: 3, stopped: false };
  return { step: d.verification ? 5 : 4, stopped: false };
}

/** "1 Sistem önerir → 2 Operatör onaylar → 3 Pompa uygular → 4 Sistem doğrular", current step highlighted. */
function StepStrip({ step, stopped }: { step: number; stopped: boolean }) {
  return (
    <ol className="mb-4 flex flex-wrap items-center gap-x-1 gap-y-1 text-[11px] font-medium" aria-label="Süreç adımları">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const done = !stopped ? n < step : n < step || n === 1;
        const cur = !stopped && n === step;
        const tone = cur ? 'bg-ink text-white' : done ? 'bg-[#E7F6EC] text-[#15803D]' : 'bg-gray-100 text-gray-500';
        return (
          <li key={label} className="flex items-center gap-1" aria-current={cur ? 'step' : undefined}>
            <span className={`flex items-center gap-1 rounded-full px-2 py-1 ${tone}`}>
              {done ? <Check size={11} aria-hidden="true" /> : <span className="font-bold">{n}</span>}{label}
            </span>
            {n < 4 && <ArrowRight size={12} className="text-gray-400" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

function Section({ n, q, children }: { n: number; q: string; children: React.ReactNode }) {
  return (
    <div className="mt-4">
      <h3 className="text-[11px] font-semibold uppercase tracking-widest text-muted">{n}. {q}</h3>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

/** "Ne olur?": before → after for the three network numbers. Same function (`evaluate`) as everywhere else. */
function Effect({ before, after, note }: { before: NetState; after: NetState; note?: string }) {
  const rows: [string, string, string][] = [
    ['Şebekeye giden bor', before.boron == null ? '—' : `${trFmt(before.boron)} mg/l`, after.boron == null ? '—' : `${trFmt(after.boron)} mg/l`],
    ['Çalışan kuyu sayısı', String(before.running), String(after.running)],
    ['Toplam debi', `${Math.round(before.flow)} m³/sa`, `${Math.round(after.flow)} m³/sa`],
  ];
  return (
    <>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
        {rows.map(([l, a, b]) => (
          <div key={l} className="contents">
            <dt className="text-muted">{l}</dt>
            <dd className="text-right font-medium">{a} <span aria-hidden="true">→</span><span className="sr-only">sonra</span> <b>{b}</b></dd>
          </div>
        ))}
      </dl>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </>
  );
}

function Line({ state, children }: { state: 'done' | 'wait'; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      {state === 'done' ? <Check size={16} className="mt-0.5 shrink-0 text-[#16A34A]" aria-hidden="true" /> : <Clock size={16} className="mt-0.5 shrink-0 text-[#9A5B00]" aria-hidden="true" />}
      <span className={state === 'wait' ? 'text-[#9A5B00]' : ''}>{children}</span>
    </li>
  );
}

/** After approval the card turns into a live progress view. */
function Progress({ d, wo, now, limit }: { d: DecisionRec; wo?: WorkOrder; now: number; limit: number }) {
  const { markWorkDone } = useStore();
  const opt = d.chosen;
  const pumpTxt = opt?.pumps.map((p) => `${k(p.name)} %${p.from}→%${p.to}`).join(', ') ?? '';
  const manual = d.kind === 'manuel';
  const replied = !!d.replyAtMs && now >= d.replyAtMs;
  const v = d.verification;
  const hasPumps = !!opt && opt.pumps.length > 0;
  return (
    <ul className="space-y-2 rounded-xl bg-bg p-3 text-sm" aria-live="polite">
      <Line state="done"><b>Onaylandı</b> (Operatör: {d.by}, {d.at})</Line>
      {manual ? (
        <>
          <Line state="done">İş emri oluşturuldu: <b>{wo?.text}</b></Line>
          <li className="flex items-center gap-2 pl-6">
            <label className="flex min-h-[44px] items-center gap-2 font-medium">
              <input type="checkbox" className="h-5 w-5" checked={!!wo?.doneMs} disabled={!wo || !!wo.doneMs} onChange={() => wo && markWorkDone(wo.id)} />
              Yapıldı
            </label>
            <span className="flex items-center gap-1 text-xs text-muted"><Wrench size={12} aria-hidden="true" />Saha ekibi</span>
          </li>
          <Line state={wo?.doneMs ? 'done' : 'wait'}>{wo?.doneMs ? `Saha ekibi uyguladı (${hhmm(wo.doneMs)})` : 'Saha ekibinin uygulaması bekleniyor'}</Line>
        </>
      ) : hasPumps ? (
        <>
          <Line state="done">Komut gönderildi: {pumpTxt} (Modbus, sanal)</Line>
          <Line state={replied ? 'done' : 'wait'}>{replied ? 'Pompalar yanıt verdi' : 'Pompaların yanıtı bekleniyor'}</Line>
        </>
      ) : (
        <Line state="done">Bu öneride pompa komutu yok{opt?.action === 'numune' ? '; numune talebi Laboratuvar sayfasında' : ''}.</Line>
      )}
      {hasPumps && (manual ? !!wo?.doneMs : replied) && (
        v ? (
          <Line state="done"><b className={v.ok ? 'text-[#15803D]' : 'text-[#C62828]'}>
            {v.ok ? `Hedefe ulaşıldı: şebeke bor ${trFmt(v.boron!)} mg/l (sınır ${fmtLimit(v.limit)})` : `Hedefe ulaşılamadı — numune önerilir (şebeke bor ${v.boron == null ? '—' : trFmt(v.boron)} mg/l, sınır ${fmtLimit(v.limit)})`}
          </b></Line>
        ) : (
          <Line state="wait">Doğrulama: 30 dk sonra şebeke boru ölçülecek <span className="text-xs">(demo: ~10 sn)</span> · sınır {fmtLimit(limit)} mg/l</Line>
        )
      )}
    </ul>
  );
}

/** The recommendation card. Same layout everywhere: Ne yapmalı? / Neden? / Ne olur? */
export default function RecommendationCard({ alert }: { alert: AlertItem }) {
  const { state, approve, applyAlternative, applyManual, reject, snooze, undo } = useStore();
  const [picking, setPicking] = useState(false);
  const [reason, setReason] = useState('');
  const open = effStatus(alert, Date.now()) === 'acik';
  const d = alert.decision;
  const rec = open ? recommend(alert, state.wells, state.ctx) : d?.snapshot ?? recommend(alert, state.wells, state.ctx);
  const shown: ActionOption = !open && d?.chosen ? d.chosen : rec.primary;
  const meta = ACTIONS[shown.action];
  const Icon = meta.icon;
  const wellName = state.wells.find((w) => w.id === alert.wellId)?.name ?? `Kuyu ${alert.wellId}`;
  const alt: ActionOption | null = rec.alternative;
  const wo = state.workOrders.find((w) => w.id === d?.workOrderId);
  const { step, stopped } = currentStep(d, open, state.now, wo);
  const sendsPumps = shown.pumps.length > 0;
  const decidedLabel = d ? (d.kind === 'red' ? `Reddedildi · ${d.reason}` : d.kind === 'ertele' ? `Ertelendi · ${hhmm(d.snoozeUntil!)}'e kadar` : null) : null;

  return (
    <section className="card flex h-full flex-col p-5" aria-label={`Öneri ${alert.id}`}>
      <StepStrip step={step} stopped={stopped} />
      <div className="flex items-center justify-between">
        <span className={`chip ${SEVERITY_STYLE[alert.severity]}`}>{alert.severity}</span>
        <span className="font-mono text-xs text-muted">{alert.id}</span>
      </div>
      <h2 className="mt-3 text-lg font-bold">
        <Link to={`/kuyular/${alert.wellId}`} className="hover:underline">{wellName}</Link> · {alert.title}
      </h2>
      <p className="mt-1 text-xs text-muted">
        Başladı: {agoText(alert.startedHoursAgo).toLowerCase()} · Güven<InfoTip text={TIPS.confidence} />: <b className="text-ink">{rec.confidence}</b> · Mod: {state.modeText} (sınır {fmtLimit(state.limit)} mg/l)<InfoTip text={TIPS.limit} />
      </p>

      <Section n={1} q="Ne yapmalı?">
        <div className={`flex items-start gap-3 rounded-2xl p-3 ${meta.soft}`}>
          <Icon size={26} className={`mt-0.5 shrink-0 ${meta.text}`} aria-hidden="true" />
          <div className="min-w-0">
            <div className={`text-xl font-bold leading-snug ${meta.text}`}>{shown.label}</div>
            {shown.detail && <div className={`mt-0.5 text-sm font-medium ${meta.text}`}>{shown.detail}</div>}
          </div>
        </div>
      </Section>
      <Section n={2} q="Neden?"><p className="text-sm leading-relaxed">{rec.why}</p></Section>
      <Section n={3} q="Ne olur?"><Effect before={shown.before} after={shown.after} note={shown.action === 'numune' ? 'Lab sonucu yaklaşık 24 saatte gelir.' : shown.action === 'izle' ? 'Kuyu izlemeye alınır.' : undefined} /></Section>

      {open && alt && (
        <div className="mt-4 rounded-xl border border-line p-3">
          <div className="text-[11px] font-semibold uppercase tracking-widest text-muted">Alternatif</div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <ActionChip action={alt.action} />
            <span className="text-sm font-medium">{alt.label}</span>
          </div>
          {alt.detail && <p className="mt-1 text-xs font-medium">{alt.detail}</p>}
          <p className="mt-1.5 text-xs text-muted">{alt.effect}</p>
        </div>
      )}

      <div className="mt-4" aria-live="polite">
        {open ? (
          picking ? (
            <form className="rounded-xl bg-bg p-3" onSubmit={(e) => { e.preventDefault(); if (reason.trim()) { reject(alert.id, reason.trim()); setPicking(false); setReason(''); } }}>
              <label className="block text-sm font-semibold" htmlFor={`rj-${alert.id}`}>Kısa neden</label>
              <input id={`rj-${alert.id}`} autoFocus maxLength={120} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="örn. Saha ekibi kontrol etti, sorun yok" className="btn mt-2 w-full justify-start" />
              <div className="mt-2 flex flex-wrap gap-2">
                {REJECT_REASONS.map((r) => <button key={r} type="button" className="chip bg-white text-ink ring-1 ring-line hover:bg-gray-50" onClick={() => setReason(r)}>{r}</button>)}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button type="submit" className="btn btn-dark" disabled={!reason.trim()}>Reddet</button>
                <button type="button" className="text-sm text-muted underline" onClick={() => setPicking(false)}>Vazgeç</button>
              </div>
            </form>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {sendsPumps && !shown.manual && (
                <>
                  <button type="button" className="btn btn-dark sm:col-span-2" onClick={() => approve(alert.id)}>Onayla ve pompalara gönder</button>
                  <p className="text-xs text-muted sm:col-span-2">Komut akıllı pompa kontrolörüne (Modbus/SCADA) gider; pompalar hızlarını kendisi ayarlar. Sahaya gitmek gerekmez.</p>
                  <button type="button" className="btn sm:col-span-2" onClick={() => applyManual(alert.id, 'primary')}><Wrench size={16} aria-hidden="true" />Elle uygulanacak (saha ekibi)</button>
                </>
              )}
              {sendsPumps && shown.manual && (
                <>
                  <button type="button" className="btn btn-dark sm:col-span-2" onClick={() => applyManual(alert.id, 'primary')}><Wrench size={16} aria-hidden="true" />Elle uygulanacak (saha ekibi)</button>
                  <p className="text-xs text-muted sm:col-span-2">{shown.pumps.filter((p) => !p.connected).map((p) => p.name).join(', ')} akıllı pompa kontrolörüne bağlı değil; komut gönderilemez. Tek yol saha ekibine iş emri vermek.</p>
                </>
              )}
              {!sendsPumps && (
                <>
                  <button type="button" className="btn btn-dark sm:col-span-2" onClick={() => approve(alert.id)}>Onayla</button>
                  <p className="text-xs text-muted sm:col-span-2">Bu öneride pompa komutu gönderilmez.</p>
                </>
              )}
              {alt && (alt.manual
                ? <button type="button" className="btn" onClick={() => applyManual(alert.id, 'alternative')}>Alternatifi elle uygula</button>
                : <button type="button" className="btn" onClick={() => applyAlternative(alert.id)}>Alternatifi uygula</button>)}
              {!alt && <button type="button" className="btn" disabled>Alternatifi uygula</button>}
              <button type="button" className="btn" onClick={() => setPicking(true)}>Reddet</button>
              <button type="button" className="btn sm:col-span-2" onClick={() => snooze(alert.id)}>Ertele (1 saat)</button>
            </div>
          )
        ) : d && (
          <div className="space-y-2">
            {decidedLabel ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-bg px-3 py-2.5 text-sm">
                <span><b>{decidedLabel}</b> · {d.at} · {d.by}</span>
                {d.undo && <button type="button" className="btn !min-h-[44px]" onClick={() => undo(alert.id)}><Undo2 size={16} aria-hidden="true" />Geri al</button>}
              </div>
            ) : (
              <>
                <Progress d={d} wo={wo} now={state.now} limit={state.limit} />
                {d.undo && (
                  <div className="flex justify-end"><button type="button" className="btn !min-h-[44px]" onClick={() => undo(alert.id)}><Undo2 size={16} aria-hidden="true" />Geri al</button></div>
                )}
              </>
            )}
            {d.modbus && d.modbus.length > 0 && (
              <div className="rounded-xl bg-ink px-3 py-2 font-mono text-xs leading-relaxed text-[#A7F3D0]">
                {d.modbus.map((m) => <div key={m}>{m}</div>)}
              </div>
            )}
          </div>
        )}
      </div>
      <p className="mt-auto pt-4 text-xs text-muted">Sistem önerir, operatör onaylar, pompa uygular, sistem doğrular. Son karar her zaman operatörde.</p>
    </section>
  );
}
