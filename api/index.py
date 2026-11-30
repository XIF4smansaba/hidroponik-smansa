import os
from flask import Flask, send_from_directory, request, jsonify

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
PUBLIC_DIR = os.path.join(BASE_DIR, 'public')

app = Flask(
    __name__,
    static_folder=os.path.join(PUBLIC_DIR, 'static'),
    static_url_path='/static'
)

# Data Master 4 Varietas Sayuran Segar Kebun SMAN 1 Bangkalan
DAFTAR_SAYUR = [
    {"id": "kangkung", "nama": "Kangkung Hidroponik", "harga": 3000, "lubang": 1, "untung": 2200},
    {"id": "pakcoy",   "nama": "Pakcoy Hijau",        "harga": 4000, "lubang": 1, "untung": 3000},
    {"id": "selada",   "nama": "Selada Air Krispi",   "harga": 5000, "lubang": 2, "untung": 3800},
    {"id": "samhong",  "nama": "Samhong King Jumbo",  "harga": 7000, "lubang": 3, "untung": 5500}
]


# ==============================================================================
# 1. FUNGSI (def) & PERCABANGAN (if - elif - else)
# ==============================================================================
def hitung_takaran_ab_mix(minggu, volume_liter):
    if minggu == 1:
        dosis, fase, ppm, ph = 0.0, "Minggu 1 — Fase Semai (Air Baku)", "0 – 100 PPM", "5.8 – 6.2"
    elif minggu == 2:
        dosis, fase, ppm, ph = 2.5, "Minggu 2 — Adaptasi Pindah Tanam", "500 – 700 PPM", "5.8 – 6.5"
    elif minggu == 3:
        dosis, fase, ppm, ph = 4.0, "Minggu 3 — Vegetatif Aktif", "800 – 1.000 PPM", "6.0 – 6.5"
    else:
        dosis, fase, ppm, ph = 5.0, "Minggu 4 — Pembesaran & Siap Panen", "1.050 – 1.200 PPM", "6.0 – 6.5"

    return {
        "fase": fase,
        "pekatan_a_ml": round(dosis * volume_liter, 1),
        "pekatan_b_ml": round(dosis * volume_liter, 1),
        "target_ppm": ppm,
        "ph_ideal": ph
    }


# ==============================================================================
# 2. FUNGSI REKURSIF & PERULANGAN (for)
# ==============================================================================
def hitung_daun_rekursif(minggu):
    if minggu <= 1:
        return 2
    return hitung_daun_rekursif(minggu - 1) + (minggu * 2)


def buat_proyeksi_pertumbuhan(batas_minggu):
    return [
        {
            "minggu": m,
            "jumlah_daun": hitung_daun_rekursif(m),
            "tinggi_cm": round(3.0 + (m * 4.2), 1)
        }
        for m in range(1, batas_minggu + 1)
    ]


# ==============================================================================
# 3. ALGORITMA GREEDY
# ==============================================================================
def rekomendasi_paket_greedy(anggaran, stok_kustom=None):
    if stok_kustom is not None:
        tersedia = []
        peta = {s["id"]: s for s in DAFTAR_SAYUR}
        for vid, qty in stok_kustom.items():
            if vid in peta and int(qty) > 0:
                for _ in range(int(qty)):
                    tersedia.append({
                        "id": vid,
                        "nama": peta[vid]["nama"],
                        "harga": peta[vid]["harga"]
                    })
        tersedia.sort(key=lambda x: x["harga"])
    else:
        tersedia = sorted(DAFTAR_SAYUR, key=lambda x: x["harga"])

    terpilih, sisa, total_bayar = [], anggaran, 0
    for item in tersedia:
        if sisa >= item["harga"]:
            terpilih.append({
                "id": item["id"],
                "nama": item["nama"],
                "harga": item["harga"]
            })
            sisa -= item["harga"]
            total_bayar += item["harga"]

    return {
        "paket_terpilih": terpilih,
        "total_bayar": total_bayar,
        "sisa_anggaran": sisa
    }


# ==============================================================================
# 4. DYNAMIC PROGRAMMING (0/1 Knapsack)
# ==============================================================================
def optimasi_pipa_dp(kapasitas_lubang):
    n = len(DAFTAR_SAYUR)
    dp = [[0] * (kapasitas_lubang + 1) for _ in range(n + 1)]

    for i in range(1, n + 1):
        lubang = DAFTAR_SAYUR[i - 1]["lubang"]
        untung = DAFTAR_SAYUR[i - 1]["untung"]
        for w in range(1, kapasitas_lubang + 1):
            if lubang <= w:
                dp[i][w] = max(untung + dp[i - 1][w - lubang], dp[i - 1][w])
            else:
                dp[i][w] = dp[i - 1][w]

    w, terpilih, terpakai = kapasitas_lubang, [], 0
    for i in range(n, 0, -1):
        if dp[i][w] != dp[i - 1][w]:
            item = DAFTAR_SAYUR[i - 1]
            terpilih.append({
                "nama": item["nama"],
                "lubang": item["lubang"],
                "untung": item["untung"]
            })
            terpakai += item["lubang"]
            w -= item["lubang"]

    return {
        "nilai_panen_maksimal": dp[n][kapasitas_lubang],
        "lubang_terpakai": terpakai,
        "kapasitas_lubang": kapasitas_lubang,
        "varietas_terpilih": terpilih
    }


# ==============================================================================
# 5. KALKULATOR MODAL, PENGELUARAN & PEMASUKAN BUDIDAYA
# ==============================================================================
def hitung_bisnis_hidroponik(jumlah_lubang, harga_jual_rata):
    pipa_dan_rangka = jumlah_lubang * 7500
    pompa_dan_tandon = 145000 if jumlah_lubang <= 20 else 230000
    netpot_dan_flanel = jumlah_lubang * 1500
    alat_ukur_tds_ph = 95000
    modal_awal = pipa_dan_rangka + pompa_dan_tandon + netpot_dan_flanel + alat_ukur_tds_ph

    benih_rockwool = jumlah_lubang * 600
    nutrisi_ab_mix = max(15000, jumlah_lubang * 900)
    listrik_air = 20000 if jumlah_lubang <= 20 else 35000
    biaya_operasional = benih_rockwool + nutrisi_ab_mix + listrik_air

    estimasi_pack = max(1, int(round(jumlah_lubang * 0.85)))
    pemasukan_kotor = estimasi_pack * harga_jual_rata
    laba_bersih = pemasukan_kotor - biaya_operasional
    siklus_bep = round(modal_awal / laba_bersih, 1) if laba_bersih > 0 else 0

    return {
        "modal_awal": modal_awal,
        "rincian_modal": [
            {"item": f"Pipa NFT & Rangka ({jumlah_lubang} lubang)", "biaya": pipa_dan_rangka},
            {"item": "Pompa Celup & Tandon Air", "biaya": pompa_dan_tandon},
            {"item": f"Netpot & Kain Flanel ({jumlah_lubang} set)", "biaya": netpot_dan_flanel},
            {"item": "TDS/PPM Meter & pH Paper/Meter", "biaya": alat_ukur_tds_ph}
        ],
        "biaya_operasional": biaya_operasional,
        "rincian_operasional": [
            {"item": f"Benih & Rockwool ({jumlah_lubang} kotak)", "biaya": benih_rockwool},
            {"item": "Pupuk Nutrisi AB Mix (1 siklus)", "biaya": nutrisi_ab_mix},
            {"item": "Listrik Pompa & Air Baku", "biaya": listrik_air}
        ],
        "estimasi_pack": estimasi_pack,
        "pemasukan_kotor": pemasukan_kotor,
        "laba_bersih": laba_bersih,
        "siklus_bep": siklus_bep
    }


# ==============================================================================
# ROUTING API (VERCEL & LOKAL) + SERVE STATIC HTML UNTUK TESTING LOKAL
# ==============================================================================
@app.route('/api/hitung', methods=['POST'])
@app.route('/api/index', methods=['POST'])
@app.route('/', methods=['POST'])
def api_hitung():
    try:
        p = request.get_json(silent=True) or {}
        minggu = max(1, min(4, int(p.get('minggu', 2))))
        liter = max(1.0, float(p.get('liter', 10)))
        anggaran = max(0, int(p.get('anggaran', 15000)))
        lubang = max(4, min(100, int(p.get('lubang', 12))))
        harga_rata = max(2000, int(p.get('harga_rata', 5000)))
        stok_kustom = p.get('stok_kustom', None)

        return jsonify({
            "status": "success",
            "nutrisi": hitung_takaran_ab_mix(minggu, liter),
            "pertumbuhan": buat_proyeksi_pertumbuhan(minggu),
            "greedy": rekomendasi_paket_greedy(anggaran, stok_kustom),
            "dp": optimasi_pipa_dp(min(20, lubang)),
            "bisnis": hitung_bisnis_hidroponik(lubang, harga_rata)
        })
    except Exception as exc:
        return jsonify({"status": "error", "message": str(exc)}), 400


@app.route('/')
@app.route('/index.html')
def serve_home():
    return send_from_directory(PUBLIC_DIR, 'index.html')


@app.route('/simulasi')
@app.route('/simulasi.html')
def serve_simulasi():
    return send_from_directory(PUBLIC_DIR, 'simulasi.html')


@app.route('/kalkulator')
@app.route('/kalkulator.html')
def serve_kalkulator():
    return send_from_directory(PUBLIC_DIR, 'kalkulator.html')


if __name__ == '__main__':
    print("==========================================================")
    print("  HIDROPONIK SMANSA — KELOMPOK 4 XI F4 SMAN 1 BANGKALAN")
    print("  Buka di browser: http://127.0.0.1:5000")
    print("==========================================================")
    app.run(debug=True, port=5000)
