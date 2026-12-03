import type { ReactNode } from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';

// "Veri ve yöntem" section of the landing page. Figures come from data/ (CSVs and the two notebooks).
interface Source { id: string; role: string; name: string; from: string; content: ReactNode; why: string; stage: string; note?: string }

const US: Source = {
  id: 'usgs', role: 'Genel model', name: 'USGS · Western USA su ve gaz kimyası, 1930–2006',
  from: 'ABD Jeoloji Araştırmaları Kurumu’nun ScienceBase arşivi. 20 alt bölümün CSV dosyaları Python betiğiyle indirilip birleştirildi.',
  content: 'Konum, su tipi, sıcaklık, pH, iletkenlik, bor ve klorür bilgileri.',
  why: 'Büyük ve çeşitli bir küme üzerinden iletkenlik, sıcaklık ve bor arasındaki genel ilişkiyi incelemek için.',
  stage: 'İlk regresyon modelinin eğitimi ve testi.',
};
const TR: Source[] = [
  {
    id: 'alasehir', role: 'Ana Türkiye veri seti', name: 'Alaşehir (Manisa) · 16 kuyu, 30 ölçüm',
    from: 'Tonkul vd. (2021) çalışmasından derlendi.',
    content: <>2017 yılı: yağışlı dönemde 16, kurak dönemde 14 ölçüm. Sıcaklık 19,0–26,4 °C · iletkenlik 329–7.910 µS/cm · klorür 10–250 mg/l · bor 0,023–22,5 mg/l. 30 ölçümün 10’unda bor 1 mg/l veya üzerinde.</>,
    why: 'Aynı kuyunun iki ayrı dönemde ölçülmüş olması, kuyunun davranışını dönemler arasında karşılaştırmaya ve kuyuya özgü kalibrasyonu sınamaya imkân veriyor.',
    stage: 'İki dönemi de bulunan 14 kuyuyla kalibrasyon testi. Arayüzdeki SK13, SK2, SK8 ve SK12 demo kuyuları bu veriden uyarlandı.',
  },
  {
    id: 'salihli', role: 'Bağımsız bölgesel sınama', name: 'Salihli (Manisa) · 20 örnek',
    from: 'Özen & Tarcan verileri (1990–2007 arası farklı tarihler).',
    content: 'Sıcaklık 10,7–90 °C · iletkenlik 420–2.700 µS/cm · bor 0,3–67 mg/l.',
    why: 'ABD modeli bu bölgeyi eğitim sırasında görmedi; modelin farklı bir bölgede nasıl davrandığı bu veriyle değerlendirildi.',
    stage: 'Genel modelin sınanması.',
    note: 'Örneklerin tamamı kuyu ölçümü değildir: 10 kuyu/kaynak, 6 dere, 2 atık su, 1 termal kaynak, 1 jeotermal kuyu.',
  },
  {
    id: 'jeo', role: 'Jeotermal akışkan kimyası', name: 'Germencik-Ömerbeyli, Alaşehir KLM-2, Salihli Caferbey-1 · 4 örnek',
    from: 'Filiz, Tarcan & Gemici (DEÜ); Kasap 1984; Tonkul vd. 2021 (Rabet vd. 2017); Özen & Tarcan.',
    content: 'Kuyu suyu değil, jeotermal akışkanın kendisi. Sıcaklık 90–231 °C · iletkenlik 2.700–7.200 µS/cm · bor 63–128 mg/l.',
    why: 'Kuyuya karışabilecek akışkanın kimyasal özelliklerini temsil ediyor.',
    stage: 'Bor/iletkenlik oranının ABD sıcak su örnekleriyle karşılaştırılması ve KLM-2 ile arayüzdeki jeotermal karışım senaryosu.',
  },
];

const STEPS: { title: string; text: string }[] = [
  { title: 'Genel model', text: 'ABD verisiyle, iletkenlik ve sıcaklıktan bor tahmini yapan bir regresyon modeli oluşturuldu.' },
  { title: 'Türkiye’de inceleme', text: 'Benzer iletkenlik değerlerinde bor derişiminin farklılaşabildiği görüldü: jeotermal akışkanların bor/iletkenlik oranı ABD sıcak su örneklerinden yaklaşık 4–18 kat farklıydı.' },
  { title: 'Değerlendirme', text: 'Tek bir evrensel ilişkinin her kuyu için yeterli olmayabileceği sonucuna varıldı.' },
  { title: 'Kuyuya özgü kalibrasyon', text: 'Alaşehir’de yağışlı dönem ölçümü referans, kurak dönem ölçümü tahmin hedefi olarak kullanıldı.' },
  { title: 'Tarafsız sınama', text: 'Her kuyunun tahmininde katsayı, o kuyu hariç tutularak öğrenildi.' },
];

const LIMITS = [
  'Veriler yayımlanmış çalışmalardan ve açık arşivlerden derlendi; kendi saha ölçümlerimiz değil.',
  'Sürekli sensör zaman serimiz bulunmuyor.',
  'Arayüzdeki zaman serileri demo amaçlı örnek veridir.',
  'Türkiye’deki ana kalibrasyon testi 14 kuyu ve iki dönemle sınırlı.',
  'ABD verisinin çoğu doğal kaynak ölçümü; Türkiye’deki kuyularla eşdeğer değil ve doğrudan genellenemez.',
  'Ani kirlenme olayları bu veriyle sınanmadı.',
];

function H({ children }: { children: ReactNode }) {
  return <h3 className="text-2xl font-bold">{children}</h3>;
}

function SourceBlock({ s }: { s: Source }) {
  const rows: [string, ReactNode][] = [['Nereden', s.from], ['Ne içeriyor', s.content], ['Neden seçildi', s.why], ['Katkısı', s.stage]];
  return (
    <article className="rounded-2xl border border-line p-5" aria-labelledby={`src-${s.id}`}>
      <p className="text-xs font-semibold uppercase tracking-widest text-brand">{s.role}</p>
      <h4 id={`src-${s.id}`} className="mt-1 text-lg font-bold">{s.name}</h4>
      <dl className="mt-3 grid gap-x-4 gap-y-2 text-sm leading-relaxed sm:grid-cols-[120px_1fr]">
        {rows.map(([k, v]) => <div key={k} className="contents"><dt className="font-semibold text-muted">{k}</dt><dd>{v}</dd></div>)}
      </dl>
      {s.note && <p className="mt-3 rounded-xl bg-[#FFF1DF] px-3 py-2 text-sm text-[#9A5B00]">{s.note}</p>}
    </article>
  );
}

function Bar({ label, value, width, tone }: { label: string; value: string; width: string; tone: string }) {
  return (
    <div>
      <div className="flex flex-wrap justify-between gap-2 text-sm"><span>{label}</span><b>{value}</b></div>
      <div className="mt-1 h-3 rounded-full bg-gray-100"><div className={`h-3 rounded-full ${tone}`} style={{ width }} /></div>
    </div>
  );
}

export default function DataStory() {
  return (
    <section id="veri" className="mx-auto max-w-4xl space-y-14 px-6 py-16" aria-labelledby="veri-h">
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-brand">Veri ve yöntem</p>
        <h2 id="veri-h" className="mt-2 text-3xl font-bold leading-tight">Kuyuya özgü kalibrasyonla bor tahmini</h2>
        <p className="mt-4 leading-relaxed">
          WellSense iki ölçekte veriyle geliştirildi. Bu iki grup birbirinin alternatifi değil, farklı aşamalarda birbirini tamamlıyor.
        </p>
        <div className="mt-5 grid items-stretch gap-3 md:grid-cols-[1fr_auto_1fr]">
          <div className="rounded-2xl bg-bg p-4">
            <b>ABD verisi (USGS)</b>
            <p className="mt-1 text-sm text-muted">Büyük ve çeşitli küme: genel ilişkinin incelenmesi ve ilk regresyon modelinin eğitimi.</p>
          </div>
          <ArrowRight className="hidden self-center text-muted md:block" aria-label="ardından" />
          <ArrowDown className="justify-self-center text-muted md:hidden" aria-label="ardından" />
          <div className="rounded-2xl bg-[#E8F0FE] p-4">
            <b>Türkiye verileri</b>
            <p className="mt-1 text-sm text-muted">Hedef bölge: jeotermal koşullarda değerlendirme, kuyuya özgü kalibrasyonun sınanması ve karışım senaryoları.</p>
          </div>
        </div>
      </header>

      <div className="space-y-4">
        <H>Veri kaynakları</H>
        <SourceBlock s={US} />
        <div className="rounded-2xl bg-bg p-5">
          <h4 className="font-bold">ABD verisi: ham küme ve modelde kullanılan bölüm</h4>
          <div className="mt-3 space-y-3">
            <Bar label="Ham veri (13 sütun)" value="1.847 satır" width="100%" tone="bg-gray-400" />
            <Bar label="Modelde kullanılan" value="316 ölçüm · 243 konum" width="17.1%" tone="bg-brand" />
          </div>
          <ul className="mt-4 list-disc space-y-1 pl-5 text-sm leading-relaxed">
            <li>Birçok satırda ölçümler eksik olduğu için yalnızca iletkenlik, sıcaklık ve borun birlikte bulunduğu, iletkenliği sıfırdan büyük kayıtlar seçildi.</li>
            <li>pH modele alınmadı: hedef, düşük maliyetli saha sensörleriyle çalışmak.</li>
            <li>İletkenlik ve bor çok geniş aralıkta değiştiği için logaritmik dönüşüm uygulandı.</li>
            <li>Eğitim ve test rastgele satırlara göre değil, konumlara göre ayrıldı: 228 eğitim, 88 test.</li>
            <li>Kullanılan ölçümlerin 239’u doğal kaynak, 63’ü sondaj kuyusu, 14’ü akarsu. Bu nedenle sonuçlar Türkiye’deki kuyulara doğrudan genellenemez.</li>
          </ul>
        </div>
        {TR.map((s) => <SourceBlock key={s.id} s={s} />)}
      </div>

      <div>
        <H>Veriden modele</H>
        <ol className="mt-5">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative flex gap-4 pb-5 last:pb-0">
              {i < STEPS.length - 1 && <span className="absolute bottom-0 left-4 top-8 w-px bg-line" aria-hidden="true" />}
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-bold text-white">{i + 1}</span>
              <div><b>{s.title}</b><p className="mt-0.5 text-sm leading-relaxed text-muted">{s.text}</p></div>
            </li>
          ))}
        </ol>
        <div className="mt-6 rounded-2xl border-2 border-brand p-5">
          <p className="text-center text-2xl font-bold">B = B<sub>lab</sub> × (EC / EC<sub>lab</sub>)<sup>2,51</sup></p>
          <dl className="mx-auto mt-4 grid max-w-md grid-cols-[70px_1fr] gap-y-1 text-sm">
            <dt className="font-bold">B</dt><dd>Tahmin edilen bor (mg/l)</dd>
            <dt className="font-bold">B<sub>lab</sub></dt><dd>Kuyunun laboratuvarda ölçülen referans boru (mg/l)</dd>
            <dt className="font-bold">EC</dt><dd>Güncel iletkenlik (µS/cm)</dd>
            <dt className="font-bold">EC<sub>lab</sub></dt><dd>Referans numune anındaki iletkenlik (µS/cm)</dd>
            <dt className="font-bold">2,51</dt><dd>Alaşehir verisinden öğrenilen katsayı</dd>
          </dl>
        </div>
        <p className="mt-4 rounded-2xl bg-[#E8F0FE] p-5 text-lg font-semibold leading-snug">
          WellSense, her kuyu için aynı bor-iletkenlik ilişkisini varsaymak yerine, kuyunun kendi laboratuvar referansından yararlanarak tahminini kalibre eder.
        </p>
      </div>

      <div>
        <H>Sonuçlar</H>
        <p className="mt-2 text-sm text-muted">14 Alaşehir kuyusu ve iki dönemle yapılan ön testin sonuçlarıdır. Sınır aşımı: bor 1 mg/l veya üzeri.</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-3">
          <li className="rounded-2xl bg-[#E8F0FE] p-4"><div className="text-3xl font-bold">0,35 mg/l</div><div className="text-sm">ortalama tahmin hatası (borun değişmediğini varsayan temel yaklaşımda 0,68 mg/l)</div></li>
          <li className="rounded-2xl bg-[#E7F6EC] p-4"><div className="text-3xl font-bold">5 / 5</div><div className="text-sm">sınır aşımı tespit edildi</div></li>
          <li className="rounded-2xl bg-[#FFF1DF] p-4"><div className="text-3xl font-bold">1 / 9</div><div className="text-sm">temiz kuyuda yanlış alarm</div></li>
        </ul>
        <figure className="mx-auto mt-5 max-w-xl">
          <img src="/figures/kalibrasyon.png" alt="Kurak dönemde tahmin edilen ve laboratuvarda ölçülen bor değerleri" className="w-full rounded-2xl border border-line" />
          <figcaption className="mt-2 text-center text-sm leading-relaxed text-muted">Kurak dönemde tahmin edilen bor ile laboratuvarda ölçülen borun karşılaştırması. Kesikli çizgi ideal tahmin doğruluğunu gösterir.</figcaption>
        </figure>
      </div>

      <div>
        <H>Veri sınırlılıkları</H>
        <ul className="mt-4 list-disc space-y-2 rounded-2xl border border-line p-5 pl-9 leading-relaxed">
          {LIMITS.map((l) => <li key={l}>{l}</li>)}
        </ul>
        <p className="mt-4 leading-relaxed"><b>Sonraki aşama:</b> gerçek sahada sürekli sensör verisi toplamak ve model katsayılarını bu verilerle yeniden öğrenmek.</p>
      </div>
    </section>
  );
}
