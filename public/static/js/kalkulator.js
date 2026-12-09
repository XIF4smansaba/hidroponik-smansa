async function hitungSemua() {
    const lubang = Math.max(4, parseInt(document.getElementById('inLubang').value) || 12);
    const harga = Math.max(2000, parseInt(document.getElementById('inHarga').value) || 5000);
    const liter = Math.max(5, parseFloat(document.getElementById('inLiter').value) || 15);
    const minggu = Math.max(1, Math.min(4, parseInt(document.getElementById('inMinggu').value) || 2));

    let data;
    try {
        const res = await fetch('/api/hitung', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lubang, harga_rata: harga, liter, minggu })
        });
        if (!res.ok) throw new Error();
        data = await res.json();
    } catch {
        data = hitungFallbackLokal(lubang, harga, liter, minggu);
    }

    const b = data.bisnis;
    document.getElementById('outModalAwal').innerText = `Rp${b.modal_awal.toLocaleString('id-ID')}`;
    document.getElementById('outOperasional').innerText = `Rp${b.biaya_operasional.toLocaleString('id-ID')}`;
    document.getElementById('outPemasukan').innerText = `Rp${b.pemasukan_kotor.toLocaleString('id-ID')}`;
    document.getElementById('outPackInfo').innerText = `Estimasi ±${b.estimasi_pack} pack siap jual`;
    document.getElementById('outLaba').innerText = `Rp${b.laba_bersih.toLocaleString('id-ID')}`;
    document.getElementById('outBep').innerText = b.siklus_bep > 0 ? `Balik modal: ±${b.siklus_bep} siklus panen` : "Sesuaikan harga jual / lubang";

    document.getElementById('listModalAlat').innerHTML = b.rincian_modal.map(r => `
        <div class="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-100">
            <span class="font-semibold text-slate-700">${r.item}</span>
            <strong class="text-rose-700">Rp${r.biaya.toLocaleString('id-ID')}</strong>
        </div>
    `).join('');

    document.getElementById('listBahanPakai').innerHTML = b.rincian_operasional.map(r => `
        <div class="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-100">
            <span class="font-semibold text-slate-700">${r.item}</span>
            <strong class="text-amber-700">Rp${r.biaya.toLocaleString('id-ID')}</strong>
        </div>
    `).join('');

    const n = data.nutrisi;
    document.getElementById('outNutrisi').innerHTML = `
        <p class="font-bold text-emerald-900">${n.fase}</p>
        <p>Pekat A: <strong class="text-rose-600">${n.pekatan_a_ml} ml</strong> • Pekat B: <strong class="text-blue-600">${n.pekatan_b_ml} ml</strong></p>
        <p class="text-xs text-slate-500">Target: ${n.target_ppm} | pH: ${n.ph_ideal}</p>
    `;

    document.getElementById('outPertumbuhan').innerHTML = `<ul class="space-y-1.5 text-xs">${
        data.pertumbuhan.map(p => `<li class="flex justify-between bg-white px-3 py-1.5 rounded-lg border"><span>Minggu ${p.minggu}</span><strong>${p.jumlah_daun} daun (±${p.tinggi_cm} cm)</strong></li>`).join('')
    }</ul>`;

    document.getElementById('outDp').innerHTML = `
        <p class="text-lg font-extrabold text-emerald-700">Potensi Untung: Rp${data.dp.nilai_panen_maksimal.toLocaleString('id-ID')}</p>
        <p class="text-xs text-slate-600">Rekomendasi bibit (${data.dp.lubang_terpakai}/${data.dp.kapasitas_lubang} slot sampel): <strong>${data.dp.varietas_terpilih.map(v => v.nama).join(', ')}</strong></p>
    `;
}

function hitungFallbackLokal(lubang, harga, liter, minggu) {
    const pipa = lubang * 7500, pompa = lubang <= 20 ? 145000 : 230000, netpot = lubang * 1500, tds = 95000;
    const modal = pipa + pompa + netpot + tds;
    const benih = lubang * 600, ab = Math.max(15000, lubang * 900), listrik = lubang <= 20 ? 20000 : 35000;
    const ops = benih + ab + listrik;
    const pack = Math.max(1, Math.round(lubang * 0.85)), masuk = pack * harga, laba = masuk - ops;
    const dMap = { 1: [0, "Minggu 1 — Semai", "0-100 PPM"], 2: [2.5, "Minggu 2 — Pindah Tanam", "500-700 PPM"], 3: [4, "Minggu 3 — Vegetatif", "800-1000 PPM"], 4: [5, "Minggu 4 — Panen", "1050-1200 PPM"] };
    const [d, fase, ppm] = dMap[minggu];
    const daun = m => m <= 1 ? 2 : daun(m - 1) + m * 2;
    return {
        bisnis: {
            modal_awal: modal, biaya_operasional: ops, estimasi_pack: pack, pemasukan_kotor: masuk, laba_bersih: laba,
            siklus_bep: laba > 0 ? +(modal / laba).toFixed(1) : 0,
            rincian_modal: [
                { item: `Pipa NFT & Rangka (${lubang} lubang)`, biaya: pipa },
                { item: "Pompa Celup & Tandon Air", biaya: pompa },
                { item: `Netpot & Kain Flanel (${lubang} set)`, biaya: netpot },
                { item: "TDS/PPM Meter & pH Meter", biaya: tds }
            ],
            rincian_operasional: [
                { item: `Benih & Rockwool (${lubang} kotak)`, biaya: benih },
                { item: "Pupuk Nutrisi AB Mix", biaya: ab },
                { item: "Listrik Pompa & Air Baku", biaya: listrik }
            ]
        },
        nutrisi: { fase, pekatan_a_ml: +(d * liter).toFixed(1), pekatan_b_ml: +(d * liter).toFixed(1), target_ppm: ppm, ph_ideal: "5.8 – 6.5" },
        pertumbuhan: Array.from({ length: minggu }, (_, i) => ({ minggu: i + 1, jumlah_daun: daun(i + 1), tinggi_cm: +(3 + (i + 1) * 4.2).toFixed(1) })),
        dp: {
            nilai_panen_maksimal: 11300,
            lubang_terpakai: 6,
            kapasitas_lubang: Math.min(20, lubang),
            varietas_terpilih: [
                { nama: "Samhong King Jumbo" },
                { nama: "Selada Air Krispi" },
                { nama: "Pakcoy Hijau" }
            ]
        }
    };
}

document.addEventListener('DOMContentLoaded', hitungSemua);
