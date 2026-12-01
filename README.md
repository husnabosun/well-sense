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
| `/` | Station overview |
| `/kuyular/:id` | Well detail (Onayla / Reddet / Geri al write to the decision log) |
| `/ikiz` | Digital twin: flow + time sliders, cross-section, 48 h forecast, events |
| `/karar-gunlugu` | Decision log |

Other sidebar entries (Uyarılar, Laboratuvar, Model performansı, Ayarlar) are placeholders. The UI is in Turkish; code is in English.

## Digital twin

`src/lib/twin.ts` holds the model as pure functions; both the cross-section (`WellCrossSection.tsx`) and the forecast chart use them. The flow-to-mixing relation is a literature-based assumption until pilot data exists.

At Q = 45 m³/sa the limit is crossed after about 12 h. The recommended max flow computed from the specified formula (largest integer Q with boron < 0.95 mg/l for all 48 h) is **34 m³/sa**, which also matches the reference screenshot. The brief said 33; the formula as written gives 34 (Q = 34 peaks at 0.943 mg/l, Q = 35 at 0.983 mg/l).

## Stack

Vite, React, TypeScript, Tailwind CSS 3, Recharts, Framer Motion, lucide-react, react-router-dom.
