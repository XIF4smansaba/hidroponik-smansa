const WA_NUMBER = "6288299649424"; // +62 882-9964-9424

const KATALOG_SAYUR = [
    { id: "pakcoy",  nama: "Pakcoy Hijau",       emoji: "🥬", harga: 5000, berat: "250 gr", panen: "25 Hari", tag: "Terlaris",        bg: "from-emerald-100/90 via-lime-50 to-teal-100/70",  desc: "Daging daun tebal, manis alami, favorit warga SMANSA." },
    { id: "selada",  nama: "Selada Air Krispi",  emoji: "🥗", harga: 5000, berat: "200 gr", panen: "28 Hari", tag: "Bebas Pestisida", bg: "from-sky-100/80 via-cyan-50 to-emerald-100/70",   desc: "Daun keriting renyah tanpa rasa pahit, cocok untuk salad." },
    { id: "samhong", nama: "Samhong King Jumbo", emoji: "🌿", harga: 5000, berat: "300 gr", panen: "30 Hari", tag: "Premium SMANSA",  bg: "from-amber-100/80 via-lime-50 to-emerald-100/70", desc: "Sawi keriting ukuran jumbo dengan tekstur lembut." }
];

let cart = [];

function renderKatalog() {
    const grid = document.getElementById('katalogGrid');
    if (!grid) return;
    grid.innerHTML = KATALOG_SAYUR.map((item, idx) => `
        <div class="glass-card product-card reveal-item rounded-[1.75rem] p-5 flex flex-col justify-between" style="transition-delay: ${idx * 70}ms">
            <div>
                <div class="flex items-center justify-between text-[11px] font-bold mb-3">
                    <span class="bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full">${item.tag}</span>
                    <span class="text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">⏱️ ${item.panen}</span>
                </div>
                <div class="h-28 rounded-2xl bg-gradient-to-br ${item.bg} border border-white flex items-center justify-center text-6xl mb-4 shadow-inner transition-transform duration-300 hover:scale-105">
                    ${item.emoji}
                </div>
                <h3 class="font-extrabold text-emerald-950 text-base">${item.nama}</h3>
                <p class="text-xs font-bold text-emerald-600 mt-0.5">${item.berat} • Segar & Higienis</p>
                <p class="text-xs text-slate-600 mt-2 leading-relaxed">${item.desc}</p>
            </div>
            <div class="mt-5 pt-3.5 border-t border-emerald-100 space-y-2.5">
                <div class="flex items-center justify-between">
                    <span class="text-[11px] font-bold text-slate-400">Harga Panen</span>
                    <span class="font-extrabold text-emerald-950 text-lg">Rp${item.harga.toLocaleString('id-ID')}</span>
                </div>
                <div class="grid grid-cols-2 gap-2">
                    <button onclick="addToCart('${item.id}')" class="action-btn bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200">
                        + Keranjang
                    </button>
                    <button onclick="quickOrderWA('${item.id}')" class="action-btn bg-gradient-to-r from-emerald-600 to-teal-600 text-white">
                        <i class="fab fa-whatsapp"></i> Pesan WA
                    </button>
                </div>
            </div>
        </div>
    `).join('');
}

function quickOrderWA(id) {
    const p = KATALOG_SAYUR.find(x => x.id === id);
    if (!p) return;
    const msg = `Halo Tim Hidroponik SMAN 1 Bangkalan!%0ASaya ingin memesan *${p.nama}* (1 pack - Rp${p.harga.toLocaleString('id-ID')}). Apakah stok tersedia?`;
    window.open(`https://wa.me/${WA_NUMBER}?text=${msg}`, '_blank');
}

function addToCart(id) {
    const p = KATALOG_SAYUR.find(x => x.id === id);
    if (!p) return;
    const ex = cart.find(c => c.id === id);
    if (ex) ex.qty += 1;
    else cart.push({ ...p, qty: 1 });
    updateCartUI();
    showToast(`${p.nama} masuk ke keranjang pesanan!`, "🧺");
}

function changeCartQty(id, delta) {
    const idx = cart.findIndex(c => c.id === id);
    if (idx === -1) return;
    cart[idx].qty += delta;
    if (cart[idx].qty <= 0) cart.splice(idx, 1);
    updateCartUI();
}

function clearCart() { cart = []; updateCartUI(); }

function updateCartUI() {
    const qty = cart.reduce((a, b) => a + b.qty, 0);
    ['cartCountBadge', 'cartCountBadgeMobile', 'cartCountText'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerText = qty;
    });
    const list = document.getElementById('cartItemsList');
    if (!list) return;
    list.innerHTML = cart.length === 0
        ? `<p class="text-center text-slate-400 py-4 text-xs">Keranjang masih kosong.</p>`
        : cart.map(c => `
            <div class="flex justify-between items-center bg-slate-50 p-2.5 rounded-xl border">
                <div>
                    <p class="font-bold text-xs text-emerald-950">${c.emoji} ${c.nama}</p>
                    <p class="text-[11px] text-emerald-700 font-semibold">Rp${(c.harga * c.qty).toLocaleString('id-ID')}</p>
                </div>
                <div class="flex items-center gap-1.5">
                    <button onclick="changeCartQty('${c.id}', -1)" class="w-6 h-6 rounded-lg bg-white border border-slate-200 font-bold text-xs hover:bg-rose-50">−</button>
                    <span class="text-xs font-extrabold w-5 text-center">${c.qty}</span>
                    <button onclick="changeCartQty('${c.id}', 1)" class="w-6 h-6 rounded-lg bg-white border border-slate-200 font-bold text-xs hover:bg-emerald-50">+</button>
                </div>
            </div>
        `).join('');
    document.getElementById('cartTotal').innerText = `Rp${cart.reduce((a, b) => a + b.harga * b.qty, 0).toLocaleString('id-ID')}`;
}

function openCartModal() { updateCartUI(); document.getElementById('cartModal').classList.remove('hidden'); }
function closeCartModal() { document.getElementById('cartModal').classList.add('hidden'); }

function checkoutWhatsApp() {
    if (!cart.length) return showToast("Pilih minimal 1 sayuran dulu!", "⚠️");
    const buyer = (document.getElementById('buyerNameInput').value || "Warga SMANSA").trim();
    const total = cart.reduce((a, b) => a + b.harga * b.qty, 0);
    const items = cart.map(c => `- ${c.nama} (${c.qty} pack)`).join('%0A');
    const text = `Halo Tim Hidroponik SMAN 1 Bangkalan!%0ASaya *${buyer}* ingin memesan hasil panen:%0A${items}%0A*Total Estimasi: Rp${total.toLocaleString('id-ID')}*`;
    window.open(`https://wa.me/${WA_NUMBER}?text=${text}`, '_blank');
}

const GALLERY_DATA = Array.from({ length: 10 }, (_, i) => ({
    src: `/static/img/foto${i + 1}.jpeg`,
    title: `Dokumentasi Kebun Hidroponik SMANSA #${i + 1}`,
    desc: "Kegiatan budidaya dan pemeliharaan instalasi pipa NFT di SMA Negeri 1 Bangkalan."
}));

function renderGallery() {
    const grid = document.getElementById('galleryGrid');
    if (!grid) return;
    grid.innerHTML = GALLERY_DATA.map((g, i) => {
        const fb = `https://placehold.co/400x300/065f46/ecfdf5?text=Kebun+SMANSA+%23${i + 1}`;
        return `<div onclick="openGalleryModal(${i})" class="reveal-item rounded-2xl overflow-hidden h-32 sm:h-36 cursor-pointer border-2 border-white hover:border-emerald-500 shadow group"><img src="${g.src}" onerror="this.onerror=null;this.src='${fb}';" class="w-full h-full object-cover group-hover:scale-110 transition duration-500"></div>`;
    }).join('');
}

function openGalleryModal(i) {
    const g = GALLERY_DATA[i];
    const fb = `https://placehold.co/800x600/065f46/ecfdf5?text=Kebun+SMANSA+%23${i + 1}`;
    const img = document.getElementById('modalPhotoImg');
    img.onerror = function() { this.onerror = null; this.src = fb; };
    img.src = g.src;
    document.getElementById('modalPhotoTitle').innerText = g.title;
    document.getElementById('modalPhotoDesc').innerText = g.desc;
    document.getElementById('galleryModal').classList.remove('hidden');
}
function closeGalleryModal() { document.getElementById('galleryModal').classList.add('hidden'); }

let toastTimer;
function showToast(msg, icon = "🌿") {
    document.getElementById('toastMsg').innerText = msg;
    document.getElementById('toastIcon').innerText = icon;
    document.getElementById('toastBox').classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => document.getElementById('toastBox').classList.add('hidden'), 3000);
}
function closeToast() { document.getElementById('toastBox').classList.add('hidden'); }

function initScrollReveal() {
    const items = document.querySelectorAll('.reveal-item');
    if (!('IntersectionObserver' in window)) {
        items.forEach(el => el.classList.add('is-visible'));
        return;
    }
    const obs = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                obs.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1 });
    items.forEach(el => obs.observe(el));
}

document.addEventListener('DOMContentLoaded', () => {
    renderKatalog();
    renderGallery();
    updateCartUI();
    initScrollReveal();
});
