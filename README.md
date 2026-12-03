# WellSense

Jeotermal bölgelerdeki içme ve sulama suyu kuyuları için operatör paneli (Water AI Hackathon 2026 prototipi).
Kuyudaki boru ucuz sensörlerden (iletkenlik, sıcaklık, debi) **tahmin eder**, sorun görünce **öneri** verir, öneriyi **dijital ikizde denetir** ve kararı **operatöre** bırakır.

> **Durum:** prototip. Canlı sensör ve pompa bağlantısı yoktur; ekrandaki canlı değerler, geçmiş kayıtlar ve etki rakamları örnek veridir. Kuyuların başlangıç değerleri ve laboratuvar numuneleri gerçek Alaşehir ölçümlerinden uyarlanmıştır.

## Çalıştırma

```bash
npm install
npm run dev     # http://localhost:5173
npm test
npm run build
```

## Mimari

Düz çizgi: bu repoda çalışan kısım. Kesikli çizgi: planlanan kısım.

```mermaid
flowchart LR
  subgraph Saha
    S[Sensörler: EC, sıcaklık, debi]
    P[Pompa kontrolörü]
    L[Laboratuvar raporu PDF]
  end
  subgraph Veri["Veri çalışması (data/)"]
    N[Defterler] --> K[Kalibrasyon katsayısı]
  end
  subgraph Tarayici["Tarayıcı (React)"]
    SIM[Örnek veri ve senaryolar] --> E[Bor tahmini]
    E --> R[Kural tabanlı öneri]
    R --> UI[Operatör arayüzü]
    UI <--> T[Dijital ikiz simülasyonu]
    UI --> D[(Kayıt defteri, localStorage)]
    O[Çevrimdışı PDF okuyucu]
  end
  subgraph Sunucu["Vercel"]
    F["api/lab-summary"]
  end
  C[Claude API]
  K --> E
  L --> F --> C
  C --> F --> UI
  L -. API yoksa .-> O --> UI
  S -. planlanan .-> E
  UI -. planlanan .-> P
  R -. planlanan: AI açıklaması .-> C
```

## Karar akışı

```mermaid
flowchart TD
  A[Ölçüm: EC, sıcaklık] --> B[Bor tahmini: kuyunun son lab sonucuna göre]
  B --> C{Kaynak ne?}
  C -- EC ve sıcaklık birlikte artmış --> G[Jeotermal karışım]
  C -- yalnız EC artmış --> H[Tuzlanma: numune al]
  C -- tek sensör sıçramış --> I[Sensör arızası: kontrol et]
  G --> J{Bor / etkin sınır}
  J -- 0,8 altı --> K[İzle]
  J -- 0,8 ile 1 arası --> L[İzle, numune al]
  J -- sınır üstü --> M[İçme suyu: durdur · Sulama: karıştır]
  H & I & K & L & M --> N[Öneri kartı: ne yapmalı, neden, ne olur]
  N -. isteğe bağlı .-> T[Dijital ikizde dene]
  T --> N
  N --> O{Operatör}
  O -- onaylar --> P[Pompa komutu veya iş emri · sanal]
  O -- reddeder / erteler --> Q[Kayıt defteri]
  P --> V[Doğrulama: şebeke boru] --> Q
```

## Yapay zekâ nerede?

| Parça | Bugün | Plan |
| --- | --- | --- |
| Bor tahmini | Kalibrasyon formülü `B = B_lab × (EC / EC_lab)^2,5` | Saha verisiyle öğrenen model |
| Öneri | Sabit kurallar (`src/lib/recommend.ts`) | Kurallar kalır |
| "Neden?" açıklaması | Hazır cümle şablonları | AI yazar |
| Laboratuvar PDF özeti | Claude API (anahtar yoksa çevrimdışı kural okuyucu) | |

```mermaid
sequenceDiagram
  participant U as Operatör
  participant W as Arayüz
  participant F as api/lab-summary
  participant C as Claude
  U->>W: PDF yükler
  W->>F: PDF + kuyu bağlamı
  F->>C: istek (API anahtarı yalnız sunucuda)
  C-->>F: JSON (eksik alan null)
  F-->>W: doğrulanmış sonuç
  Note over W: Hata veya 15 sn aşımı: tarayıcıda çevrimdışı okuma
  W-->>U: özet, onaya sunulur
  U->>W: kaydeder, kuyu yeniden kalibre edilir
```

## Demo senaryosu

1. Açılış sayfası → **Demoyu dene** (baştan başlamak için "Demoyu sıfırla").
2. **Uyarılar:** Kuyu 3 için açık öneri hazır.
3. **Dijital ikizde dene:** devam et, debiyi düşür, karıştır, durdur.
4. **Karara dön:** onayla veya reddet; sonuç doğrulanır ve kayıt defterine yazılır.
5. **Dijital ikiz** sorun yokken de kullanılır: sızıntı, ani karışım, aşırı çekim, tuzlanma, sensör arızası. Gerçek veriyi değiştirmez; tahminler varsayıma dayanır.
6. **Laboratuvar:** `public/demo-lab/` içindeki örnek PDF'i yükle.

## Çalışmamız

### Özet

Jeotermal bölgelerde kuyu suyuna karışan sıcak akışkan, içme ve sulama suyunu bor açısından riske atar. Bor yalnızca laboratuvarda, aralıklı olarak ölçülür. WellSense, sürekli ölçülebilen iletkenlikten, kuyunun kendi laboratuvar referansını kullanarak boru tahmin eder.

### Yöntem

1. ABD açık arşivi ve Gediz Grabeni'ndeki yayımlanmış çalışmalar derlendi.
2. İletkenlik ve sıcaklıktan bor tahmin eden regresyon modeli eğitildi (`data/train_model.ipynb`).
3. Model Türkiye'de sınandı: jeotermal akışkanlar aynı iletkenlikte yaklaşık 4–18 kat fazla bor taşıyor; ABD modeli aşımların ~%31'ini (Salihli) ve ~%50'sini (Alaşehir) yakaladı.
4. Kuyu bazlı kalibrasyon kuruldu: `B = B_lab × (EC / EC_lab)^2,51`. Yağışlı dönem referans, kurak dönem hedef; her kuyu tahmin edilirken katsayı o kuyu hariç öğrenildi (`data/turkiye_dogrulama.ipynb`).

### Sonuçlar (14 Alaşehir kuyusu)

| Ölçüt | Kuyu bazlı kalibrasyon |
| --- | --- |
| Ortalama hata | 0,35 mg/l ("bor değişmez": 0,68) |
| Yakalanan aşım (≥ 1 mg/l) | 5 / 5 |
| Yanlış alarm | 9 temiz kuyudan 1'i |

![Kurak dönem tahminleri](public/figures/kalibrasyon.png)

### Veri kaynakları

| Veri | Boyut | Kaynak | Kullanım |
| --- | --- | --- | --- |
| Western USA wells & hot springs, 1930–2006 | 1.847 satır (316 uygun) | USGS, ScienceBase | model eğitimi |
| Alaşehir kuyuları | 30 ölçüm | Tonkul vd. 2021, Environmental Earth Sciences 80:261 | kalibrasyon, demo kuyuları |
| Salihli | 20 örnek | Özen & Tarcan | bağımsız sınama |
| Jeotermal akışkanlar | 4 örnek | Filiz, Tarcan & Gemici (DEÜ); Kasap 1984; Tonkul vd. 2021; Özen & Tarcan | karışım hesabı |

### Sınırlılıklar

Küçük örneklemli (14 kuyu, iki dönem) bir ön testtir; ani olaylar bu veriyle sınanmadı. Sıradaki adım sahada sürekli sensör verisiyle pilot çalışmadır.

## Klasör yapısı

```
api/            Vercel sunucusuz fonksiyon (PDF → Claude)
assets/brand/   özgün logo dosyaları
data/           ölçümler, analiz defterleri, sonuçlar
public/         logo, örnek PDF'ler, açılış sayfası grafiği
src/
  config/       sabitler ve gerçek veri okuma
  lib/          tahmin, öneri, simülasyon, durum yönetimi, testler
  components/   arayüz parçaları (well/: kuyu sekmeleri, charts/: grafikler)
  pages/        sayfalar
```

## Claude API kurulumu

```bash
npm i -g vercel
vercel link
vercel env add ANTHROPIC_API_KEY   # isteğe bağlı: DEMO_TOKEN
vercel dev
```

`npm run dev` ile `/api` yoktur; yükleme çevrimdışı okuyucuyu kullanır. Korumalar: yalnız PDF, en çok 4,5 MB ve 5 sayfa, IP başına 10 istek / 10 dk, isteğe bağlı `DEMO_TOKEN`.

## Teknoloji

Vite, React, TypeScript, Tailwind CSS, Recharts, Framer Motion, react-router, pdf.js, zod, Vitest.
