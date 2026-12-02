# WellSense

Operator dashboard demo for drinking- and irrigation-water wells in geothermal regions (Water AI Hackathon 2026). Boron is estimated from cheap sensors (electrical conductivity, temperature, flow).

> **All data is mock/synthetic.** There is no real sensor or model connection. Series are generated deterministically in `src/lib/mockData.ts` (no `Math.random`). The "Örnek veri" / "Seviye 1 · sentetik veri" badges stay on screen on purpose.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build
```

## Pages

| Route | Page |
| --- | --- |
| `/` | Station overview ("Nasıl çalışır?" strip, KPIs, open alerts) |
| `/kuyular`, `/kuyular/:id` | Wells; well detail with recommendation card, calibration and lab comparison |
| `/ikiz` | Digital twin: "Senaryo dene" (demo scenarios), flow + time sliders, cross-section, 48 h forecast |
| `/uyarilar` | Alerts with recommendation cards |
| `/laboratuvar` | Sample requests and results; PDF upload with AI summary (every result re-calibrates the well) |
| `/kayit-defteri` | Ledger: alerts, decisions, pump commands, work orders, samples. CSV and print (PDF) export. `/karar-gunlugu` and `/kanit-arsivi` redirect here |
| `/model` | Etki özeti: computed KPIs (prevented exceedances, early warning, compliance, lab agreement), estimate-vs-lab scatter, "Yöntem hakkında" modal |

The UI is in Turkish; code is in English.

## Recommendation flow

"Sistem önerir, operatör onaylar, pompa uygular, sistem doğrular." All plan numbers (network boron, running wells, total flow) come from `evaluate()` / `netState()` in `src/lib/recommend.ts`; network boron is the flow-weighted mean of running wells. Wells with `pumpConnected: false` (Kuyu 4) can only be handled by a field work order. In the demo the 30 min verification wait is simulated in about 10 s (`VERIFY_SIM_MS`).

Boron estimate per well: `boronLab × (EC / ecLab)^2.5` (`calibration` in `src/config/constants.ts`); each lab result replaces the calibration.

## Real data

The demo wells are adapted from Alaşehir wells (Tonkul vd. 2021, `data/alasehir_tonkul2021.csv`): Kuyu 1 ← SK13, Kuyu 2 ← SK2, Kuyu 3 ← SK8, Kuyu 4 ← SK12 (not pump-connected). Baseline EC, temperature and boron are the real "kurak" values (SK12 only has a "yagisli" sample). The "Jeotermal sızıntı" scenario mixes in the KLM-2 end-member (`data/jeotermal_akiskan_tr.csv`). The CSVs are bundled at build time (`src/config/alasehir.ts`), so nothing is fetched at run time.

## Laboratuvar: PDF upload + AI summary

`api/lab-summary.ts` is a Vercel serverless function that sends the PDF to the Anthropic Messages API (`claude-haiku-5-5`) and returns validated JSON (zod, one retry). The key exists only on the server (`ANTHROPIC_API_KEY`); the frontend never calls Anthropic. Guardrails: PDF only, up to 4,5 MB (Vercel's request limit) and 5 pages, 10 requests / 10 min per IP (in-memory), optional `DEMO_TOKEN` (sent as `x-demo-token`; the Lab page asks for it if the server requires it).

If the call fails, times out (15 s) or the app is offline, the PDF is read in the browser with pdf.js (bundled, no CDN) and a rule-based summary is shown as "Otomatik özet (çevrimdışı)". Sample reports: `public/demo-lab/` (regenerate with `python data/scripts/make_demo_lab_pdfs.py`).

```bash
npm i -g vercel
vercel link
vercel env add ANTHROPIC_API_KEY      # optionally also DEMO_TOKEN
vercel dev                            # local, serves the app and /api
vercel --prod                         # deploy
```

`npm run dev` (plain Vite) has no `/api`, so uploads always use the offline reader there. Copy `.env.example` to `.env.local` for local keys (git-ignored).

## Tests

```bash
npm test
```

## Digital twin

`src/lib/twin.ts` holds the model as pure functions; both the cross-section (`WellCrossSection.tsx`) and the forecast chart use them. The flow-to-mixing relation is a literature-based assumption until pilot data exists.

The recommended max flow (largest integer Q with boron below 0.95 × limit for all 48 h) depends on the active limit: 27 m³/sa at 1 mg/l, 32 at 1,5 mg/l, 41 at 2,4 mg/l (checked against a brute-force search in `src/lib/store.test.ts`). Earlier notes quoting 33/34 m³/sa came from a version of the twin without the mode-dependent limit.

## Stack

Vite, React, TypeScript, Tailwind CSS 3, Recharts, Framer Motion, lucide-react, react-router-dom.
