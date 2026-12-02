import os, time, requests

OUT = "data/raw/usgs_western"
os.makedirs(OUT, exist_ok=True)

HEADERS = {"Accept": "application/json", "User-Agent": "well-sense-hackathon/1.0"}

# Senin gönderdiğin listedeki 20 alt bölüm
CHILD_IDS = [
    "64dd54c2d34e5f6cd552ba1b", "64dc1d18d34e5f6cd5524b94", "64cc26dcd34e2d58db2fa9b4",
    "64dc1fe8d34e5f6cd5524ba7", "64dc2021d34e5f6cd5524ba9", "64dc1e70d34e5f6cd5524b98",
    "64dc1e3ad34e5f6cd5524b96", "64dc1ccbd34e5f6cd5524b8f", "64dff2cbd34e5f6cd553c6a3",
    "64dc1b55d34e5f6cd5524b83", "64dc2134d34e5f6cd5524bad", "64dfd8afd34e5f6cd553c304",
    "64dc2055d34e5f6cd5524bab", "64dc1c07d34e5f6cd5524b87", "64dc1b9bd34e5f6cd5524b85",
    "64dc1f72d34e5f6cd5524ba5", "64dc1c8fd34e5f6cd5524b8c", "64dc1c3bd34e5f6cd5524b89",
    "64dc1f36d34e5f6cd5524ba2", "64dc1ed4d34e5f6cd5524ba0",
]

ok, failed = 0, []
for cid in CHILD_IDS:
    r = requests.get(f"https://www.sciencebase.gov/catalog/item/{cid}",
                     params={"format": "json"}, headers=HEADERS, timeout=60)
    try:
        item = r.json()
    except ValueError:
        print(f"[!] {cid}: JSON gelmedi (HTTP {r.status_code}). İlk 200 karakter:")
        print(r.text[:200].replace("\n", " "))
        failed.append(cid)
        continue

    found = False
    for f in item.get("files", []):
        name = f.get("name", "")
        if name.lower().endswith("_water.csv"):
            data = requests.get(f["url"], headers={"User-Agent": HEADERS["User-Agent"]}, timeout=120)
            with open(os.path.join(OUT, name), "wb") as fh:
                fh.write(data.content)
            print("indirildi:", name, f"({len(data.content)//1024} KB)")
            ok += 1
            found = True
    if not found:
        print(f"[?] {cid}: _water.csv bulunamadı. Dosyalar:", [f.get("name") for f in item.get("files", [])])
    time.sleep(0.5)  # sunucuyu yormamak için

print(f"\nBitti: {ok} dosya indirildi, {len(failed)} bölüm başarısız.")