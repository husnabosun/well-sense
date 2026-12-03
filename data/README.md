# data/

| Dosya | İçerik | Kim kullanıyor |
| --- | --- | --- |
| `alasehir_tonkul2021.csv` | Alaşehir kuyu ölçümleri (Tonkul vd. 2021) | uygulama (`src/config/alasehir.ts`), doğrulama defteri |
| `jeotermal_akiskan_tr.csv` | Jeotermal akışkan örnekleri | uygulama (karışım uç üyesi KLM-2), doğrulama defteri |
| `salihli_ozen_tarcan.csv` | Salihli ölçümleri (Özen & Tarcan) | doğrulama defteri |
| `usgs_merged.csv` | USGS Western USA 1930–2006 (birleştirilmiş) | `train_model.ipynb` |
| `train_model.ipynb` | ABD verisiyle model eğitimi → `model.json`, `metrics.json` | |
| `turkiye_dogrulama.ipynb` | Türkiye'de sınama ve kuyu bazlı kalibrasyon → `kalibrasyon.json`, `figures/` | |
| `kalibrasyon.json` | Kalibrasyon katsayısı ve test sonuçları | uygulama (açılış sayfası) |
| `scripts/` | Veri indirme ve örnek PDF üretme betikleri | |
| `requirements.txt` | Defterler için Python paketleri (`pip install -r data/requirements.txt`) | |

Defterler dosyaları bu klasöre göre okur; dosyaları taşımayın.
