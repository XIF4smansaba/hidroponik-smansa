import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ============================================================================
// 1. WEB AUDIO API & TOAST
// ============================================================================
let soundEnabled = true, audioCtx = null;
function playSfx(type) {
    if (!soundEnabled) return;
    if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audioCtx = new AC();
    }
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
    osc.connect(gain); gain.connect(audioCtx.destination);
    if (type === 'click') {
        osc.frequency.setValueAtTime(540, now); osc.frequency.exponentialRampToValueAtTime(780, now + 0.06);
        gain.gain.setValueAtTime(0.11, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.start(now); osc.stop(now + 0.07);
    } else if (type === 'water') {
        osc.type = 'triangle'; osc.frequency.setValueAtTime(320, now); osc.frequency.exponentialRampToValueAtTime(680, now + 0.16);
        gain.gain.setValueAtTime(0.14, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now); osc.stop(now + 0.18);
    } else if (type === 'harvest' || type === 'coin') {
        const notes = type === 'coin' ? [880, 1174, 1568] : [523, 659, 784];
        notes.forEach((f, i) => {
            const o = audioCtx.createOscillator(), g = audioCtx.createGain();
            o.type = 'triangle'; o.connect(g); g.connect(audioCtx.destination);
            o.frequency.setValueAtTime(f, now + i * 0.065);
            g.gain.setValueAtTime(0.13, now + i * 0.065); g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.18);
            o.start(now + i * 0.065); o.stop(now + i * 0.065 + 0.18);
        });
    } else {
        osc.type = 'sawtooth'; osc.frequency.setValueAtTime(170, now); osc.frequency.linearRampToValueAtTime(95, now + 0.2);
        gain.gain.setValueAtTime(0.13, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now); osc.stop(now + 0.22);
    }
}

function toggleSound() {
    soundEnabled = !soundEnabled;
    document.getElementById('soundToggleBtn').innerText = soundEnabled ? '🔊 Suara: ON' : '🔇 Suara: OFF';
}

let toastTimer;
function showToast(msg, icon = "🌿") {
    document.getElementById('toastMsg').innerText = msg;
    document.getElementById('toastIcon').innerText = icon;
    document.getElementById('toastBox').classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => document.getElementById('toastBox').classList.add('hidden'), 3000);
}
function closeToast() { document.getElementById('toastBox').classList.add('hidden'); }

// ============================================================================
// 2. SWITCHER 3 MINI-GAME & PERAN SISWA / GURU
// ============================================================================
let activeGame = '3d';
function switchGame(mode) {
    playSfx('click');
    activeGame = mode;
    ['3d', 'arcade', 'cook'].forEach(m => {
        document.getElementById('panel-' + m).classList.toggle('hidden', m !== mode);
        document.getElementById('gtab-' + m).classList.toggle('active', m === mode);
    });
    if (mode === '3d') { onResize3D(); stopArcadeLoop(); }
    else if (mode === 'arcade') { drawArcadeIdle(); }
    else { stopArcadeLoop(); }
}

function setPlayerRole(role) {
    playSfx('click');
    document.getElementById('role-siswa').className = role === 'siswa' ? "px-2.5 py-1 rounded-lg bg-emerald-600 text-white transition" : "px-2.5 py-1 rounded-lg text-emerald-900 transition";
    document.getElementById('role-guru').className = role === 'guru' ? "px-2.5 py-1 rounded-lg bg-emerald-600 text-white transition" : "px-2.5 py-1 rounded-lg text-emerald-900 transition";
    if (robotHatMesh) robotHatMesh.material.color.setHex(role === 'guru' ? 0xd97706 : 0x16a34a);
    showToast(role === 'guru' ? "Mode Guru Pembina aktif! Topi kebun berwarna emas." : "Mode Siswa Penjaga Kebun aktif!", role === 'guru' ? "👩‍🏫" : "🧑‍🎓");
}

// ============================================================================
// 3. GAME 1: GREENHOUSE 3D SMANSA (DEKORASI LENGKAP + GERAK CEPAT)
// ============================================================================
let scene, camera, renderer, controls, raycaster, pointer;
let clock = new THREE.Clock();
let dirLight, hemiLight, winGlassMat, waterLiquidMesh, pumpMesh, uvLightGroup, hoverRingMesh;
let robotGroup, robotLeftArm, robotRightArm, robotLeftLeg, robotRightLeg, robotCarryGroup, robotHatMesh;
let robotTargetPos = new THREE.Vector3(0, 0, 2.7), robotTargetYaw = Math.PI, robotHopVel = 0, robotY = 0;
let npcGroup, npcHeadMesh, npcFaceMat, npcBadgeSprite, lastNpcMood = 'happy';
let dustPoints, stepParticleTimer = 0;

let camLerpActive = false;
let camGoalPos = new THREE.Vector3(0.5, 7.2, 10.2);
let camGoalTarget = new THREE.Vector3(0.4, 1.1, -0.5);

const hangingLights = [], lightBeams = [], flowDots = [], tankBubbles = [];
const plateGroups = [], slotMeshes = [], clickableObjects = [];
const particles3D = [], rippleRings = [], floatingSprites = [], springAnims = [];
const keysPressed = {};

const HARGA_SAYUR = { pakcoy: 4000, selada: 5000, samhong: 7000, kangkung: 3000 };
const g3d = {
    coins: 15000, level: 1, combo: 1, lightMode: 'day', selectedSeed: 'pakcoy',
    waterFilled: false, pumpOn: false, ppm: 0,
    upgrades: { pipes: false, pump: false, uv: false },
    npcIdx: 0, npcBudget: 12000, npcPatience: 100,
    slots: Array.from({ length: 6 }, () => ({ seed: null, stage: 0, plantGroup: null, hasPest: false, pestGroup: null })),
    plateItems: [],
    counterStock: { pakcoy: 0, selada: 0, samhong: 0, kangkung: 0 }
};

const NPC_ROLES = [
    { name: "🧑‍🎓 Siswa SMANSA", shirt: 0xf8fafc, pants: 0x64748b, skin: 0xfde68a, budgets: [8000, 10000, 12000] },
    { name: "👩‍🏫 Guru Batik",     shirt: 0x9a3412, pants: 0x1e293b, skin: 0xfcd34d, budgets: [14000, 16000, 20000] },
    { name: "🧑 Pengunjung",      shirt: 0x0284c7, pants: 0x334155, skin: 0xfef08a, budgets: [10000, 15000, 18000] }
];

function lerpAngle(current, target, factor) {
    let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return current + diff * factor;
}

function makeCanvasTex(w, h, drawFn) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    drawFn(c.getContext('2d'), w, h);
    return new THREE.CanvasTexture(c);
}

function spawnRippleRing(pos, colorHex = 0x10b981, maxScale = 2.6) {
    const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.22, 0.34, 28),
        new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, pos.y + 0.08, pos.z);
    ring.userData = { life: 1.0, maxScale };
    scene.add(ring);
    rippleRings.push(ring);
}

function spawnFloatingText3D(pos, text, bgColor = '#059669') {
    const tex = makeCanvasTex(256, 80, (g) => {
        g.fillStyle = bgColor;
        g.beginPath(); g.roundRect(10, 10, 236, 60, 20); g.fill();
        g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.stroke();
        g.fillStyle = '#ffffff'; g.font = '800 26px Plus Jakarta Sans'; g.textAlign = 'center';
        g.fillText(text, 128, 49);
    });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.scale.set(1.75, 0.55, 1);
    sp.position.set(pos.x, pos.y + 1.1, pos.z);
    sp.userData = { life: 1.0 };
    scene.add(sp);
    floatingSprites.push(sp);
}

function triggerSpringPop(obj) {
    obj.scale.set(0.05, 0.05, 0.05);
    springAnims.push({ obj, t: 0 });
}

// --- Hiasan Ruangan Greenhouse agar Hidup & Meriah ---
function addGreenhouseDecorations(woodMat, frameMat) {
    // 1. Kusen Jendela Belakang
    [-4.5, -1.5, 1.5, 4.5].forEach(wx => {
        const barV = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.4, 0.2), frameMat);
        barV.position.set(wx, 3.15, -4.92);
        scene.add(barV);
    });
    const barH = new THREE.Mesh(new THREE.BoxGeometry(9.1, 0.14, 0.2), frameMat);
    barH.position.set(0, 3.15, -4.92);
    scene.add(barH);

    // 2. Bendera Hias Segitiga (Bunting Flags) warna-warni di atas ruangan
    const flagColors = [0x10b981, 0xfbbf24, 0x38bdf8, 0xf97316, 0x84cc16];
    const stringLine = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 16.5, 6), new THREE.MeshBasicMaterial({ color: 0x064e3b }));
    stringLine.rotation.z = Math.PI / 2;
    stringLine.position.set(0, 4.7, 1.5);
    scene.add(stringLine);
    for (let i = 0; i < 13; i++) {
        const flag = new THREE.Mesh(
            new THREE.ConeGeometry(0.24, 0.48, 3),
            new THREE.MeshStandardMaterial({ color: flagColors[i % flagColors.length], roughness: 0.5 })
        );
        flag.rotation.x = Math.PI;
        flag.position.set(-7.2 + i * 1.2, 4.44, 1.5);
        scene.add(flag);
    }

    // 3. Karpet Lantai (di depan meja pipa & meja kasir)
    const matPipa = new THREE.Mesh(
        new THREE.PlaneGeometry(7.2, 1.8),
        new THREE.MeshStandardMaterial({ color: 0xd1fae5, roughness: 0.9 })
    );
    matPipa.rotation.x = -Math.PI / 2;
    matPipa.position.set(-1.6, 0.015, 1.35);
    matPipa.receiveShadow = true;

    const matKasir = new THREE.Mesh(
        new THREE.PlaneGeometry(3.4, 1.5),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.9 })
    );
    matKasir.rotation.x = -Math.PI / 2;
    matKasir.position.set(4.5, 0.015, 1.55);
    matKasir.receiveShadow = true;
    scene.add(matPipa, matKasir);

    // 4. Pot Tanaman Hias di 4 Sudut Ruangan
    const potMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.7 });
    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.45 });
    [[-7.8, -3.9], [7.8, -3.9], [-7.8, 5.2], [7.8, 5.2]].forEach(([px, pz], idx) => {
        const grp = new THREE.Group();
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.32, 0.65, 14), potMat);
        pot.position.y = 0.325; pot.castShadow = true;
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.48, 0.1, 14), potMat);
        rim.position.y = 0.66;
        const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55), idx % 2 === 0 ? leafMat1 : leafMat2);
        b1.position.y = 1.15; b1.castShadow = true;
        const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38), idx % 2 === 0 ? leafMat2 : leafMat1);
        b2.position.set(0.22, 1.55, 0.12);
        grp.add(pot, rim, b1, b2);
        grp.position.set(px, 0, pz);
        scene.add(grp);
    });

    // 5. Rak Kayu Nutrisi & Bibit di Dinding Kiri
    const rack = new THREE.Group();
    const backP = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.3, 2.8), woodMat);
    backP.position.set(-8.3, 1.15, -0.8); backP.castShadow = true;
    rack.add(backP);
    // Botol Pekat A (Merah) & Pekat B (Biru)
    const botA = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.45, 12), new THREE.MeshStandardMaterial({ color: 0xe11d48 }));
    botA.position.set(-8.1, 2.52, -1.5);
    const botB = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.45, 12), new THREE.MeshStandardMaterial({ color: 0x2563eb }));
    botB.position.set(-8.1, 2.52, -1.05);
    // Nampan Semai Rockwool
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.9), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    tray.position.set(-8.1, 2.36, -0.1);
    const sprout = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.78), new THREE.MeshStandardMaterial({ color: 0x84cc16 }));
    sprout.position.set(-8.1, 2.46, -0.1);
    rack.add(botA, botB, tray, sprout);
    scene.add(rack);

    // 6. Peti Kayu Panen di Dinding Kanan
    const crateMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 });
    [[7.7, 0.35, -1.6], [7.7, 0.35, -0.5], [7.7, 1.0, -1.05]].forEach(([cx, cy, cz]) => {
        const cr = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.65, 0.95), crateMat);
        cr.position.set(cx, cy, cz); cr.castShadow = true;
        const veg = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32), leafMat2);
        veg.position.set(cx, cy + 0.38, cz);
        scene.add(cr, veg);
    });

    // 7. Gembor Air Biru di samping Meja Pipa
    const can = new THREE.Group();
    const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.45, 14), new THREE.MeshStandardMaterial({ color: 0x0284c7 }));
    canBody.position.y = 0.225; canBody.castShadow = true;
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.42, 8), new THREE.MeshStandardMaterial({ color: 0x38bdf8 }));
    spout.position.set(0.26, 0.32, 0); spout.rotation.z = -Math.PI / 3;
    can.add(canBody, spout);
    can.position.set(-5.9, 0, -0.5);
    scene.add(can);

    // 8. Poster Edukasi AB Mix (Dinding Kiri) & Papan Menu Sayur (Dinding Kanan)
    const posterTex = makeCanvasTex(256, 320, (g) => {
        g.fillStyle = '#ecfdf5'; g.fillRect(0, 0, 256, 320);
        g.fillStyle = '#059669'; g.fillRect(0, 0, 256, 65);
        g.fillStyle = '#fff'; g.font = 'bold 20px Plus Jakarta Sans'; g.textAlign = 'center';
        g.fillText('INFO AB MIX NFT', 128, 40);
        g.fillStyle = '#064e3b'; g.font = 'bold 17px Plus Jakarta Sans';
        g.fillText('• pH Ideal: 5.8 - 6.5', 128, 125);
        g.fillText('• Semai: 0-100 PPM', 128, 175);
        g.fillText('• Panen: 800-1200', 128, 225);
        g.fillText('🌿 0% PESTISIDA', 128, 280);
    });
    const posterL = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.1), new THREE.MeshStandardMaterial({ map: posterTex }));
    posterL.position.set(-8.82, 3.0, 2.2); posterL.rotation.y = Math.PI / 2;
    scene.add(posterL);

    const menuTex = makeCanvasTex(256, 320, (g) => {
        g.fillStyle = '#064e3b'; g.fillRect(0, 0, 256, 320);
        g.strokeStyle = '#fbbf24'; g.lineWidth = 10; g.strokeRect(8, 8, 240, 304);
        g.fillStyle = '#fde047'; g.font = '800 22px Plus Jakarta Sans'; g.textAlign = 'center';
        g.fillText('HARGA SAYUR', 128, 52);
        g.fillStyle = '#ffffff'; g.font = 'bold 17px Plus Jakarta Sans';
        g.fillText('Kangkung .. Rp3.000', 128, 115);
        g.fillText('Pakcoy .... Rp4.000', 128, 165);
        g.fillText('Selada .... Rp5.000', 128, 215);
        g.fillText('Samhong ... Rp7.000', 128, 265);
    });
    const menuR = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.1), new THREE.MeshStandardMaterial({ map: menuTex }));
    menuR.position.set(8.82, 3.0, 1.2); menuR.rotation.y = -Math.PI / 2;
    scene.add(menuR);
}

function build3DPlant(seedId, stage) {
    const group = new THREE.Group();
    const rw = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.32), new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.9 }));
    rw.position.y = 0.12; group.add(rw);
    if (stage === 1) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
        s.position.y = 0.27; group.add(s); return group;
    }
    if (stage === 2) {
        const lm = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.5 });
        for (let i = 0; i < 3; i++) {
            const lf = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), lm);
            lf.scale.set(1.3, 0.35, 0.8);
            const a = (i * Math.PI * 2) / 3;
            lf.position.set(Math.cos(a) * 0.15, 0.34, Math.sin(a) * 0.15); lf.rotation.y = a; group.add(lf);
        }
        return group;
    }
    if (seedId === 'pakcoy') {
        const sm = new THREE.MeshStandardMaterial({ color: 0xf1f5f9 }), lm = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.25 });
        for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI * 2) / 6;
            const st = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.32, 0.06), sm);
            st.position.set(Math.cos(a) * 0.12, 0.38, Math.sin(a) * 0.12);
            const lf = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 10), lm);
            lf.scale.set(1, 1.35, 0.35); lf.position.set(Math.cos(a) * 0.22, 0.62, Math.sin(a) * 0.22); lf.rotation.set(0.35, a, 0);
            group.add(st, lf);
        }
    } else if (seedId === 'selada') {
        const m1 = new THREE.MeshStandardMaterial({ color: 0x84cc16 }), m2 = new THREE.MeshStandardMaterial({ color: 0xbef264 });
        for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI * 2) / 8;
            const o = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2), m1);
            o.scale.set(1.1, 0.75, 0.65); o.position.set(Math.cos(a) * 0.24, 0.44, Math.sin(a) * 0.24); group.add(o);
        }
        for (let i = 0; i < 5; i++) {
            const a = (i * Math.PI * 2) / 5;
            const inn = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16), m2);
            inn.position.set(Math.cos(a) * 0.1, 0.56, Math.sin(a) * 0.1); group.add(inn);
        }
    } else if (seedId === 'samhong') {
        const lm = new THREE.MeshStandardMaterial({ color: 0x166534 }), vm = new THREE.MeshStandardMaterial({ color: 0xd9f99d });
        for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI * 2) / 6;
            const b = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.58, 0.05), lm);
            b.position.set(Math.cos(a) * 0.18, 0.58, Math.sin(a) * 0.18); b.rotation.set(0.28, a, 0);
            const v = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.52, 0.07), vm);
            v.position.copy(b.position); v.rotation.copy(b.rotation); group.add(b, v);
        }
    } else {
        const sm = new THREE.MeshStandardMaterial({ color: 0x65a30d }), tm = new THREE.MeshStandardMaterial({ color: 0x4d7c0f });
        for (let i = 0; i < 9; i++) {
            const a = (i * Math.PI * 2) / 9, r = 0.08 + (i % 2) * 0.1;
            const st = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.62, 6), sm);
            st.position.set(Math.cos(a) * r, 0.52, Math.sin(a) * r);
            const lf = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 4), tm);
            lf.position.set(Math.cos(a) * (r + 0.06), 0.84, Math.sin(a) * (r + 0.06)); group.add(st, lf);
        }
    }
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.9 }));
    star.position.y = 1.15; star.userData.isFloatingStar = true;
    const aura = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.36, 20), new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.7 }));
    aura.rotation.x = -Math.PI / 2; aura.position.y = 0.08; aura.userData.isAuraRing = true;
    group.add(star, aura);
    return group;
}

function buildRobotPetani() {
    const group = new THREE.Group();
    const legMat = new THREE.MeshStandardMaterial({ color: 0x334155 });
    robotLeftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.42, 12), legMat); robotLeftLeg.position.set(-0.2, 0.21, 0);
    robotRightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.42, 12), legMat); robotRightLeg.position.set(0.2, 0.21, 0);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.46, 0.88, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }));
    body.position.y = 0.82; body.castShadow = true;
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.46, 0.15, 16), new THREE.MeshStandardMaterial({ color: 0x059669 }));
    belt.position.y = 0.62;

    const shMat = new THREE.MeshStandardMaterial({ color: 0x10b981 }), arMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8 });
    robotLeftArm = new THREE.Group(); robotLeftArm.position.set(-0.5, 1.12, 0);
    const tL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.45, 10), arMat); tL.position.set(0, -0.22, 0);
    robotLeftArm.add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), shMat), tL);

    robotRightArm = new THREE.Group(); robotRightArm.position.set(0.5, 1.12, 0);
    const tR = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.45, 10), arMat); tR.position.set(0, -0.22, 0);
    robotRightArm.add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), shMat), tR);

    robotCarryGroup = new THREE.Group(); robotCarryGroup.position.set(0, 1.2, 0.55);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 16), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
    head.position.y = 1.56; head.castShadow = true;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.22), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
    visor.position.set(0, 1.56, 0.26);
    const eMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    const eL = new THREE.Mesh(new THREE.SphereGeometry(0.055), eMat); eL.position.set(-0.13, 1.56, 0.37);
    const eR = new THREE.Mesh(new THREE.SphereGeometry(0.055), eMat); eR.position.set(0.13, 1.56, 0.37);
    robotHatMesh = new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.36, 16), new THREE.MeshStandardMaterial({ color: 0x16a34a }));
    robotHatMesh.position.y = 2.02; robotHatMesh.castShadow = true;

    group.add(robotLeftLeg, robotRightLeg, body, belt, robotLeftArm, robotRightArm, robotCarryGroup, head, visor, eL, eR, robotHatMesh);
    return group;
}

function makeNpcFaceTex(mood) {
    return makeCanvasTex(128, 128, (g) => {
        g.fillStyle = '#0f172a';
        g.beginPath(); g.arc(42, 50, 9, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(86, 50, 9, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#0f172a'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath();
        if (mood === 'happy') g.arc(64, 72, 20, 0.15 * Math.PI, 0.85 * Math.PI);
        else if (mood === 'neutral') { g.moveTo(46, 84); g.lineTo(82, 84); }
        else g.arc(64, 98, 20, 1.15 * Math.PI, 1.85 * Math.PI);
        g.stroke();
    });
}

function spawnNewNpc() {
    if (npcGroup) scene.remove(npcGroup);
    const role = NPC_ROLES[g3d.npcIdx % NPC_ROLES.length]; g3d.npcIdx++;
    g3d.npcBudget = role.budgets[Math.floor(Math.random() * role.budgets.length)];
    g3d.npcPatience = 100; lastNpcMood = 'happy';

    npcGroup = new THREE.Group();
    const pants = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.3, 0.65, 14), new THREE.MeshStandardMaterial({ color: role.pants })); pants.position.y = 0.35;
    const shirt = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.45, 8, 16), new THREE.MeshStandardMaterial({ color: role.shirt })); shirt.position.y = 0.98;
    npcHeadMesh = new THREE.Group(); npcHeadMesh.position.y = 1.68;
    npcFaceMat = new THREE.MeshBasicMaterial({ map: makeNpcFaceTex('happy'), transparent: true });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), npcFaceMat); face.position.set(0, 0, -0.34); face.rotation.y = Math.PI;
    npcHeadMesh.add(new THREE.Mesh(new THREE.SphereGeometry(0.33, 16, 16), new THREE.MeshStandardMaterial({ color: role.skin })), face);

    const badgeTex = makeCanvasTex(256, 96, (g) => {
        g.fillStyle = '#fff'; g.beginPath(); g.roundRect(8, 8, 240, 80, 24); g.fill();
        g.strokeStyle = '#f59e0b'; g.lineWidth = 6; g.stroke();
        g.fillStyle = '#064e3b'; g.font = 'bold 28px Plus Jakarta Sans'; g.textAlign = 'center';
        g.fillText(`🥬 Rp${g3d.npcBudget.toLocaleString('id-ID')}`, 128, 58);
    });
    npcBadgeSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex, transparent: true }));
    npcBadgeSprite.scale.set(1.9, 0.72, 1); npcBadgeSprite.position.set(0, 2.55, 0);

    npcGroup.add(pants, shirt, npcHeadMesh, npcBadgeSprite);
    npcGroup.position.set(4.5, 0, 5.8); npcGroup.rotation.y = Math.PI;
    scene.add(npcGroup);

    document.getElementById('npcRoleTitle').innerText = role.name;
    document.getElementById('npcBudgetBadge').innerText = `Rp${g3d.npcBudget.toLocaleString('id-ID')}`;
}

function addNetpotSlot(x, y, z, idx) {
    const np = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.14, 16), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    np.position.set(x, y, z); np.userData = { interactType: 'slot', slotIndex: idx };
    scene.add(np); slotMeshes[idx] = np; clickableObjects.push(np);
}

function initThreeScene() {
    const container = document.getElementById('threeContainer');
    scene = new THREE.Scene(); scene.background = new THREE.Color(0xdcfce7);
    camera = new THREE.PerspectiveCamera(50, container.clientWidth / container.clientHeight, 0.1, 100);
    camera.position.copy(camGoalPos);

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2.2; controls.minDistance = 4.5; controls.maxDistance = 22;
    controls.target.copy(camGoalTarget);
    controls.addEventListener('start', () => { camLerpActive = false; });

    hemiLight = new THREE.HemisphereLight(0xffffff, 0xbbf7d0, 1.05); scene.add(hemiLight);
    dirLight = new THREE.DirectionalLight(0xfffbeb, 1.3); dirLight.position.set(7, 14, 8); dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024); scene.add(dirLight);

    // Lantai Grid
    const floorTex = makeCanvasTex(256, 256, (g) => {
        g.fillStyle = '#e8f5e9'; g.fillRect(0, 0, 256, 256);
        g.strokeStyle = '#cbd5e1'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 250);
        g.fillStyle = '#f8fafc'; g.fillRect(10, 10, 114, 114); g.fillRect(132, 132, 114, 114);
    });
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(9, 7);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 14), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.65 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

    // Dinding & Papan Nama 3D
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.85 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x065f46 });
    const bWood = new THREE.Mesh(new THREE.BoxGeometry(18, 1.5, 0.3), woodMat); bWood.position.set(0, 0.75, -5);
    const bUL = new THREE.Mesh(new THREE.BoxGeometry(4.5, 3.5, 0.25), wallMat); bUL.position.set(-6.75, 3.25, -5);
    const bUR = new THREE.Mesh(new THREE.BoxGeometry(4.5, 3.5, 0.25), wallMat); bUR.position.set(6.75, 3.25, -5);
    const bTop = new THREE.Mesh(new THREE.BoxGeometry(18, 0.5, 0.35), frameMat); bTop.position.set(0, 5, -5);
    scene.add(bWood, bUL, bUR, bTop);

    winGlassMat = new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.45 });
    const win = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.3), winGlassMat); win.position.set(0, 3.15, -4.95); scene.add(win);

    const signTex = makeCanvasTex(512, 128, (g) => {
        g.fillStyle = '#064e3b'; g.fillRect(0, 0, 512, 128);
        g.strokeStyle = '#fbbf24'; g.lineWidth = 10; g.strokeRect(8, 8, 496, 112);
        g.fillStyle = '#fff'; g.font = '800 30px Plus Jakarta Sans'; g.textAlign = 'center';
        g.fillText('GREENHOUSE SMAN 1 BANGKALAN', 256, 62);
        g.fillStyle = '#a7f3d0'; g.font = '600 18px Plus Jakarta Sans'; g.fillText('HIDROPONIK NFT • KELOMPOK 4 XI F4', 256, 96);
    });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.15, 0.16), new THREE.MeshStandardMaterial({ map: signTex }));
    sign.position.set(0, 4.35, -4.78); scene.add(sign);

    [-9, 9].forEach(sx => {
        const sw = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.5, 14), woodMat); sw.position.set(sx, 0.75, 0);
        const su = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.5, 14), wallMat); su.position.set(sx, 3.25, 0);
        scene.add(sw, su);
    });

    // Tambahkan seluruh hiasan ruangan
    addGreenhouseDecorations(woodMat, frameMat);

    // Lampu Gantung + Light Beam
    [-3.5, 1.5, 5.0].forEach(lx => {
        const pL = new THREE.PointLight(0xfef08a, 1.0, 10); pL.position.set(lx, 4.4, -0.8); hangingLights.push(pL);
        const sh = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.32, 16), frameMat); sh.position.set(lx, 4.85, -0.8);
        const beam = new THREE.Mesh(
            new THREE.ConeGeometry(1.8, 3.6, 16, 1, true),
            new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false })
        );
        beam.position.set(lx, 2.9, -0.8);
        lightBeams.push(beam);
        scene.add(pL, sh, beam);
    });

    // Debu Cahaya Greenhouse
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(90 * 3);
    for (let i = 0; i < 90; i++) {
        dustPos[i * 3] = (Math.random() - 0.5) * 15;
        dustPos[i * 3 + 1] = 0.8 + Math.random() * 4.2;
        dustPos[i * 3 + 2] = (Math.random() - 0.5) * 10;
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustPoints = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xfef08a, size: 0.09, transparent: true, opacity: 0.65 }));
    scene.add(dustPoints);

    // Cincin Sorot Hover 3D
    hoverRingMesh = new THREE.Mesh(
        new THREE.RingGeometry(0.3, 0.42, 28),
        new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    hoverRingMesh.rotation.x = -Math.PI / 2;
    hoverRingMesh.visible = false;
    scene.add(hoverRingMesh);

    // Meja Pipa NFT + Tandon + Gelembung Air + Pompa
    const tbl = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.24, 2.2), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
    tbl.position.set(-1.6, 1.25, -1); tbl.castShadow = true; tbl.receiveShadow = true; scene.add(tbl);
    const pipeMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, roughness: 0.15 });
    [-1.5, -0.5].forEach(pz => {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 7.5, 20), pipeMat);
        pipe.rotation.z = Math.PI / 2; pipe.position.set(-1.6, 1.62, pz); scene.add(pipe);
    });
    for (let i = 0; i < 12; i++) {
        const d = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
        d.position.set(-5 + (i % 6) * 1.2, 1.62, i < 6 ? -1.5 : -0.5); d.visible = false; scene.add(d); flowDots.push(d);
    }
    [[-3.4, 1.88, -1.5], [-1.6, 1.88, -1.5], [0.2, 1.88, -1.5], [-3.4, 1.88, -0.5], [-1.6, 1.88, -0.5], [0.2, 1.88, -0.5]]
        .forEach(([x, y, z], i) => addNetpotSlot(x, y, z, i));

    uvLightGroup = new THREE.Group();
    const uvBar = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.15, 0.35), new THREE.MeshStandardMaterial({ color: 0x1e1b4b })); uvBar.position.set(-1.6, 3.6, -1);
    const uvTube = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.08, 0.2), new THREE.MeshBasicMaterial({ color: 0xc084fc })); uvTube.position.set(-1.6, 3.5, -1);
    const uvGlow = new THREE.PointLight(0xa855f7, 2.5, 8); uvGlow.position.set(-1.6, 3.2, -1);
    uvLightGroup.add(uvBar, uvTube, uvGlow); uvLightGroup.visible = false; scene.add(uvLightGroup);

    const tank = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 1.5), new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.35 }));
    tank.position.set(-1.6, 0.48, -1); tank.userData = { interactType: 'tank' }; scene.add(tank); clickableObjects.push(tank);
    waterLiquidMesh = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.72, 1.38), new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }));
    waterLiquidMesh.position.set(-1.6, 0.4, -1); waterLiquidMesh.visible = false; scene.add(waterLiquidMesh);

    for (let i = 0; i < 10; i++) {
        const bub = new THREE.Mesh(new THREE.SphereGeometry(0.045 + Math.random() * 0.03, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
        bub.position.set(-1.6 + (Math.random() - 0.5) * 2.1, 0.15 + Math.random() * 0.55, -1 + (Math.random() - 0.5) * 1.1);
        bub.userData = { speed: 0.35 + Math.random() * 0.4 };
        bub.visible = false; scene.add(bub); tankBubbles.push(bub);
    }

    pumpMesh = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, 0.65), new THREE.MeshStandardMaterial({ color: 0x334155 }));
    pumpMesh.position.set(0.35, 0.28, -1); pumpMesh.userData = { interactType: 'pump' }; scene.add(pumpMesh); clickableObjects.push(pumpMesh);

    // Meja Kasir Merah-Koral + 4 Piring
    const cBase = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.15, 1.8), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
    cBase.position.set(4.5, 0.575, -0.5); cBase.castShadow = true; cBase.userData = { interactType: 'counter' }; scene.add(cBase); clickableObjects.push(cBase);
    const cTrim = new THREE.Mesh(new THREE.BoxGeometry(3.66, 0.14, 1.86), new THREE.MeshStandardMaterial({ color: 0xfbbf24 })); cTrim.position.set(4.5, 0.65, -0.5);
    const cTop = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.14, 1.95), new THREE.MeshStandardMaterial({ color: 0x334155 })); cTop.position.set(4.5, 1.22, -0.5);
    scene.add(cTrim, cTop);
    [0xfef08a, 0xbae6fd, 0xfbcfe8, 0xbbf7d0].forEach((col, i) => {
        const px = 3.25 + i * 0.84;
        const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.3, 0.06, 20), new THREE.MeshStandardMaterial({ color: col })); pl.position.set(px, 1.32, -0.5); scene.add(pl);
        const pg = new THREE.Group(); pg.position.set(px, 1.35, -0.5); scene.add(pg); plateGroups.push(pg);
    });

    robotGroup = buildRobotPetani(); robotGroup.position.copy(robotTargetPos); robotGroup.rotation.y = robotTargetYaw; scene.add(robotGroup);
    spawnNewNpc();

    raycaster = new THREE.Raycaster(); pointer = new THREE.Vector2();

    renderer.domElement.addEventListener('pointermove', (e) => {
        const r = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
        pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(clickableObjects, false);
        if (hits.length) {
            const obj = hits[0].object;
            renderer.domElement.style.cursor = 'pointer';
            hoverRingMesh.visible = true;
            hoverRingMesh.position.set(obj.position.x, obj.userData.interactType === 'slot' ? 1.96 : 0.06, obj.position.z);
            const sc = obj.userData.interactType === 'slot' ? 1.0 : 2.2;
            hoverRingMesh.scale.set(sc, sc, 1);
        } else {
            renderer.domElement.style.cursor = 'grab';
            hoverRingMesh.visible = false;
        }
    });

    renderer.domElement.addEventListener('pointerdown', (e) => {
        const r = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
        pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(clickableObjects, false);
        if (!hits.length) return;
        const hd = hits[0].object.userData;
        if (hd.interactType === 'slot') interactWithSlot(hd.slotIndex);
        else if (hd.interactType === 'tank') actionFillWater();
        else if (hd.interactType === 'pump') actionTogglePump();
        else if (hd.interactType === 'counter') actionServeNpc();
    });

    window.addEventListener('resize', onResize3D);
    document.addEventListener('fullscreenchange', () => setTimeout(onResize3D, 100));
    window.addEventListener('keydown', (e) => { keysPressed[e.key.toLowerCase()] = true; });
    window.addEventListener('keyup', (e) => { keysPressed[e.key.toLowerCase()] = false; });

    // Auto-Growth setiap 3.5 detik
    setInterval(() => {
        if (activeGame !== '3d' || !g3d.pumpOn || g3d.ppm < 300) return;
        let grew = false;
        const step = g3d.upgrades.pump ? 2 : 1;
        g3d.slots.forEach((slot, idx) => {
            if (slot.seed && !slot.hasPest && slot.stage < 3) {
                slot.stage = Math.min(3, slot.stage + step);
                updateSlotVisual(idx); grew = true;
            }
        });
        if (grew) update3dHud("Tanaman tumbuh otomatis! Klik sayur berbintang emas untuk panen.");
    }, 3500);

    // Kesabaran NPC
    setInterval(() => {
        if (activeGame !== '3d') return;
        g3d.npcPatience = Math.max(0, g3d.npcPatience - 1.15);
        const bar = document.getElementById('npcPatienceBar');
        document.getElementById('npcPatienceText').innerText = `${Math.ceil(g3d.npcPatience)}%`;
        bar.style.width = `${g3d.npcPatience}%`;
        bar.className = g3d.npcPatience > 50 ? "h-full bg-emerald-500 transition-all" : g3d.npcPatience > 25 ? "h-full bg-amber-500 transition-all" : "h-full bg-rose-500 transition-all";
        const mood = g3d.npcPatience > 50 ? 'happy' : g3d.npcPatience > 25 ? 'neutral' : 'angry';
        if (mood !== lastNpcMood && npcFaceMat) { lastNpcMood = mood; npcFaceMat.map = makeNpcFaceTex(mood); npcFaceMat.needsUpdate = true; }
        if (g3d.npcPatience <= 0) { g3d.combo = 1; playSfx('error'); spawnNewNpc(); update3dHud("Pembeli berganti karena menunggu terlalu lama!"); }
    }, 500);

    // Event Hama Ulat
    setInterval(() => {
        if (activeGame !== '3d') return;
        const cands = g3d.slots.map((s, i) => ({ s, i })).filter(x => x.s.seed && !x.s.hasPest);
        if (cands.length && Math.random() < 0.5) {
            const pick = cands[Math.floor(Math.random() * cands.length)];
            pick.s.hasPest = true;
            const grp = new THREE.Group();
            [0xf97316, 0x9333ea, 0xf97316].forEach((c, k) => {
                const seg = new THREE.Mesh(new THREE.SphereGeometry(0.1), new THREE.MeshStandardMaterial({ color: c }));
                seg.position.set((k - 1) * 0.14, 0.65, 0.18); grp.add(seg);
            });
            const pos = slotMeshes[pick.i].position;
            grp.position.set(pos.x, pos.y + 0.05, pos.z);
            scene.add(grp); pick.s.pestGroup = grp; triggerSpringPop(grp);
            spawnRippleRing(pos, 0xef4444, 2.2);
            playSfx('error');
            showToast(`Hama ulat muncul di lubang #${pick.i + 1}! Klik Basmi Hama.`, "🐛");
        }
    }, 13000);

    animate3D();
}

function onResize3D() {
    const c = document.getElementById('threeContainer');
    if (!renderer || !c || c.clientWidth === 0) return;
    camera.aspect = c.clientWidth / c.clientHeight; camera.updateProjectionMatrix();
    renderer.setSize(c.clientWidth, c.clientHeight);
}

function spawnParticles(pos, col, count, isSmoke = false) {
    for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(
            isSmoke ? new THREE.SphereGeometry(0.14) : new THREE.OctahedronGeometry(0.085),
            new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95 })
        );
        m.position.set(pos.x + (Math.random() - 0.5) * 0.4, pos.y + 0.35, pos.z + (Math.random() - 0.5) * 0.4);
        m.userData = {
            vx: (Math.random() - 0.5) * (isSmoke ? 1.0 : 3.2),
            vy: isSmoke ? (1.2 + Math.random() * 1.2) : (2.4 + Math.random() * 2.5),
            vz: (Math.random() - 0.5) * (isSmoke ? 1.0 : 3.2),
            gravity: isSmoke ? -0.4 : 6.5,
            life: 1, isSmoke
        };
        scene.add(m); particles3D.push(m);
    }
}

function moveRobotTo(x, z) {
    robotTargetPos.set(x, 0, z);
    const dx = x - robotGroup.position.x, dz = z - robotGroup.position.z;
    if (Math.hypot(dx, dz) > 0.05) robotTargetYaw = Math.atan2(dx, dz);
}

function animate3D() {
    requestAnimationFrame(animate3D);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;
    const fastFactor = 1 - Math.exp(-18 * dt); // Gerak cepat & sigap!

    if (dustPoints) dustPoints.rotation.y = elapsed * 0.08;
    if (hoverRingMesh && hoverRingMesh.visible) {
        hoverRingMesh.material.opacity = 0.55 + Math.sin(elapsed * 6) * 0.35;
    }

    if (camLerpActive) {
        const cf = 1 - Math.exp(-6.5 * dt);
        camera.position.lerp(camGoalPos, cf);
        controls.target.lerp(camGoalTarget, cf);
        if (camera.position.distanceTo(camGoalPos) < 0.04) camLerpActive = false;
    }

    // Kontrol Keyboard / D-Pad CEPAT (11.5 unit/detik)
    const moveSpeed = 11.5 * dt;
    let mx = 0, mz = 0;
    if (keysPressed['w'] || keysPressed['arrowup']) mz -= 1;
    if (keysPressed['s'] || keysPressed['arrowdown']) mz += 1;
    if (keysPressed['a'] || keysPressed['arrowleft']) mx -= 1;
    if (keysPressed['d'] || keysPressed['arrowright']) mx += 1;

    let isWalking = false;
    if (mx !== 0 || mz !== 0) {
        const len = Math.hypot(mx, mz);
        mx /= len; mz /= len;
        robotTargetPos.x = Math.max(-7.2, Math.min(7.2, robotGroup.position.x + mx * moveSpeed));
        robotTargetPos.z = Math.max(-2.6, Math.min(5.0, robotGroup.position.z + mz * moveSpeed));
        robotTargetYaw = Math.atan2(mx, mz);
        isWalking = true;
    }

    const dx = robotTargetPos.x - robotGroup.position.x;
    const dz = robotTargetPos.z - robotGroup.position.z;
    const dist = Math.hypot(dx, dz);

    robotGroup.position.x += dx * fastFactor;
    robotGroup.position.z += dz * fastFactor;
    robotGroup.rotation.y = lerpAngle(robotGroup.rotation.y, robotTargetYaw, 1 - Math.exp(-20 * dt));

    if (dist > 0.08 || isWalking) {
        const swing = Math.sin(elapsed * 22) * 0.65;
        robotLeftLeg.rotation.x = swing; robotRightLeg.rotation.x = -swing;
        robotLeftArm.rotation.x = -swing * 0.85; robotRightArm.rotation.x = swing * 0.85;
        robotGroup.rotation.x = THREE.MathUtils.lerp(robotGroup.rotation.x, 0.12, fastFactor);

        stepParticleTimer += dt;
        if (stepParticleTimer > 0.1) {
            stepParticleTimer = 0;
            const puff = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), new THREE.MeshBasicMaterial({ color: 0xa7f3d0, transparent: true, opacity: 0.6 }));
            puff.position.set(robotGroup.position.x, 0.08, robotGroup.position.z);
            puff.userData = { vx: (Math.random() - 0.5) * 0.5, vy: 0.45, vz: (Math.random() - 0.5) * 0.5, gravity: 0, life: 0.5, isSmoke: true };
            scene.add(puff); particles3D.push(puff);
        }
    } else {
        robotLeftLeg.rotation.x *= 0.78; robotRightLeg.rotation.x *= 0.78;
        robotLeftArm.rotation.x *= 0.78; robotRightArm.rotation.x *= 0.78;
        robotGroup.rotation.x = THREE.MathUtils.lerp(robotGroup.rotation.x, 0, fastFactor);
    }

    robotY += robotHopVel * dt * 60;
    robotHopVel -= 0.015 * dt * 60;
    if (robotY < 0) { robotY = 0; robotHopVel = 0; }
    robotGroup.position.y = robotY;

    // NPC Masuk lebih cepat
    if (npcGroup) {
        npcGroup.position.z += (1.65 - npcGroup.position.z) * (1 - Math.exp(-9 * dt));
        if (npcHeadMesh) npcHeadMesh.rotation.x = Math.sin(elapsed * 3.5) * 0.1;
    }

    if (g3d.waterFilled && waterLiquidMesh) waterLiquidMesh.position.y = 0.4 + Math.sin(elapsed * 4) * 0.025;
    tankBubbles.forEach(b => {
        b.visible = g3d.waterFilled;
        if (b.visible) {
            b.position.y += b.userData.speed * (g3d.pumpOn ? 1.8 : 0.7) * dt;
            if (b.position.y > 0.76) b.position.y = 0.14;
        }
    });
    flowDots.forEach(d => {
        d.visible = g3d.pumpOn && g3d.waterFilled;
        if (d.visible) { d.position.x += 4.2 * dt; if (d.position.x > 2.0) d.position.x = -5.0; }
    });

    g3d.slots.forEach(s => {
        if (s.plantGroup) s.plantGroup.children.forEach(ch => {
            if (ch.userData.isFloatingStar) { ch.rotation.y += 2.8 * dt; ch.position.y = 1.15 + Math.sin(elapsed * 5) * 0.08; }
            if (ch.userData.isAuraRing) { const sc = 1 + Math.sin(elapsed * 6) * 0.12; ch.scale.set(sc, sc, 1); }
        });
    });

    for (let i = springAnims.length - 1; i >= 0; i--) {
        const a = springAnims[i];
        a.t += dt * 5.0;
        const p = Math.min(1, a.t);
        const s = p === 1 ? 1 : 1 - Math.pow(2, -8 * p) * Math.cos(p * Math.PI * 2.2);
        a.obj.scale.set(s, s, s);
        if (p >= 1) springAnims.splice(i, 1);
    }

    for (let i = rippleRings.length - 1; i >= 0; i--) {
        const r = rippleRings[i];
        r.userData.life -= dt * 1.8;
        const prog = 1 - Math.max(0, r.userData.life);
        const sc = 0.6 + prog * r.userData.maxScale;
        r.scale.set(sc, sc, 1);
        r.material.opacity = Math.max(0, r.userData.life * 0.9);
        if (r.userData.life <= 0) { scene.remove(r); rippleRings.splice(i, 1); }
    }

    for (let i = particles3D.length - 1; i >= 0; i--) {
        const pt = particles3D[i];
        pt.userData.vy -= pt.userData.gravity * dt;
        pt.position.x += pt.userData.vx * dt;
        pt.position.y = Math.max(0.05, pt.position.y + pt.userData.vy * dt);
        pt.position.z += pt.userData.vz * dt;
        pt.rotation.x += 4 * dt; pt.rotation.y += 4 * dt;
        pt.userData.life -= dt * 1.25;
        pt.material.opacity = Math.max(0, pt.userData.life);
        if (pt.userData.life <= 0) { scene.remove(pt); particles3D.splice(i, 1); }
    }

    for (let i = floatingSprites.length - 1; i >= 0; i--) {
        const sp = floatingSprites[i];
        sp.position.y += 1.1 * dt;
        sp.userData.life -= dt * 0.9;
        sp.material.opacity = Math.max(0, sp.userData.life);
        if (sp.userData.life <= 0) { scene.remove(sp); floatingSprites.splice(i, 1); }
    }

    controls.update();
    renderer.render(scene, camera);
}

function updateSlotVisual(idx) {
    const s = g3d.slots[idx];
    if (s.plantGroup) { scene.remove(s.plantGroup); s.plantGroup = null; }
    if (s.seed && s.stage > 0) {
        const p = build3DPlant(s.seed, s.stage), pos = slotMeshes[idx].position;
        p.position.set(pos.x, pos.y + 0.05, pos.z);
        scene.add(p); s.plantGroup = p;
        triggerSpringPop(p);
    }
}

function interactWithSlot(idx) {
    const s = g3d.slots[idx], pos = slotMeshes[idx].position;
    moveRobotTo(pos.x, 1.35); robotHopVel = 0.15;
    if (s.hasPest) {
        s.hasPest = false; if (s.pestGroup) { scene.remove(s.pestGroup); s.pestGroup = null; }
        spawnParticles(pos, 0xc084fc, 14); spawnRippleRing(pos, 0xc084fc, 2.2);
        spawnFloatingText3D(pos, '✨ Hama Bersih!', '#7c3aed');
        playSfx('harvest'); return;
    }
    if (!s.seed) {
        s.seed = g3d.selectedSeed; s.stage = 1; updateSlotVisual(idx);
        spawnParticles(pos, 0x38bdf8, 10); spawnRippleRing(pos, 0x10b981, 1.8);
        spawnFloatingText3D(pos, `🌱 ${s.seed.toUpperCase()}`, '#059669');
        playSfx('click');
        update3dHud(`Benih ${s.seed.toUpperCase()} ditanam! Isi air, tuang AB Mix, & nyalakan pompa.`);
    } else if (s.stage >= 3) {
        if (g3d.plateItems.length >= 4) { playSfx('error'); return showToast("4 Piring kasir penuh! Layani NPC dulu.", "🍽️"); }
        g3d.plateItems.push(s.seed); g3d.counterStock[s.seed]++;
        while (robotCarryGroup.children.length) robotCarryGroup.remove(robotCarryGroup.children[0]);
        const carried = build3DPlant(s.seed, 3); carried.scale.set(0.5, 0.5, 0.5); robotCarryGroup.add(carried);
        setTimeout(() => { while (robotCarryGroup.children.length) robotCarryGroup.remove(robotCarryGroup.children[0]); }, 850);
        s.seed = null; s.stage = 0; updateSlotVisual(idx); rebuildPlates();
        moveRobotTo(3.2, 1.3); spawnParticles(pos, 0xfbbf24, 16); spawnRippleRing(pos, 0xfbbf24, 2.5);
        spawnFloatingText3D(pos, '✂️ Panen!', '#d97706');
        playSfx('harvest');
        update3dHud("Sayur dipanen ke piring kasir! Klik Layani NPC untuk dapat koin.");
    } else {
        showToast("Tanaman sedang tumbuh. Pastikan air, AB Mix (≥300 PPM) & pompa ON!", "🌱");
    }
}

function rebuildPlates() {
    plateGroups.forEach((pg, i) => {
        while (pg.children.length) pg.remove(pg.children[0]);
        if (g3d.plateItems[i]) { const m = build3DPlant(g3d.plateItems[i], 3); m.scale.set(0.45, 0.45, 0.45); pg.add(m); }
    });
    update3dHud();
}

function select3dSeed(id) {
    playSfx('click'); g3d.selectedSeed = id;
    document.querySelectorAll('.seed-pill').forEach(b => b.classList.remove('active-seed'));
    document.getElementById('seedBtn-' + id)?.classList.add('active-seed');
}
function actionPlantNextEmpty() {
    const idx = g3d.slots.findIndex(s => !s.seed);
    if (idx === -1) return showToast("Semua lubang pipa sudah terisi!", "🌿");
    interactWithSlot(idx);
}
function actionFillWater() {
    moveRobotTo(-1.6, 1.4); robotHopVel = 0.13;
    g3d.waterFilled = true; waterLiquidMesh.visible = true;
    const p = new THREE.Vector3(-1.6, 0.8, -1);
    spawnParticles(p, 0x38bdf8, 16); spawnRippleRing(new THREE.Vector3(-1.6, 0.05, -1), 0x38bdf8, 3.2);
    spawnFloatingText3D(p, '💧 +10 Liter', '#0284c7');
    playSfx('water'); update3dHud("Tandon penuh 10L! Sekarang klik Tuang AB Mix & hidupkan Pompa.");
}
function actionTogglePump() {
    moveRobotTo(0.35, 1.4);
    if (!g3d.pumpOn && !g3d.waterFilled) { playSfx('error'); spawnParticles(pumpMesh.position, 0x64748b, 12, true); return showToast("Isi air tandon dulu!", "⚠️"); }
    playSfx('click'); g3d.pumpOn = !g3d.pumpOn;
    pumpMesh.material.color.setHex(g3d.pumpOn ? 0x16a34a : 0x334155);
    document.getElementById('g3dPumpBtn').innerText = g3d.pumpOn ? "⚡ Pompa: ON" : "⚡ Pompa: OFF";
    spawnRippleRing(pumpMesh.position, g3d.pumpOn ? 0x10b981 : 0x64748b, 2.0);
    spawnFloatingText3D(pumpMesh.position, g3d.pumpOn ? '⚡ Pompa ON' : 'Pompa OFF', g3d.pumpOn ? '#059669' : '#475569');
    update3dHud(g3d.pumpOn ? "Pompa ON! Air mengalir & tanaman tumbuh otomatis." : "Pompa OFF.");
}
function update3dMixLabels() {
    document.getElementById('g3dValA').innerText = `${document.getElementById('g3dSliderA').value} ml`;
    document.getElementById('g3dValB').innerText = `${document.getElementById('g3dSliderB').value} ml`;
}
function actionApplyAbMix() {
    if (!g3d.waterFilled) { playSfx('error'); return showToast("Isi air tandon dulu!", "⚠️"); }
    const a = +document.getElementById('g3dSliderA').value, b = +document.getElementById('g3dSliderB').value;
    g3d.ppm = Math.round((((a + b) / 2) / 10) * 200);
    waterLiquidMesh.material.color.setHex(g3d.ppm >= 300 ? 0x10b981 : 0x38bdf8);
    spawnParticles(new THREE.Vector3(-1.6, 0.8, -1), 0x10b981, 14);
    spawnFloatingText3D(new THREE.Vector3(-1.6, 0.7, -1), `🧪 ${g3d.ppm} PPM`, '#0d9488');
    playSfx('water'); update3dHud(`Nutrisi AB Mix dituang (${g3d.ppm} PPM)! Nyalakan pompa agar tumbuh.`);
}
function actionGrowPlants() {
    if (!g3d.pumpOn || g3d.ppm < 300) { playSfx('error'); return showToast("Pastikan Air, AB Mix (≥300 PPM), & Pompa ON!", "⚠️"); }
    g3d.slots.forEach((s, i) => {
        if (s.seed && !s.hasPest && s.stage < 3) {
            s.stage++; updateSlotVisual(i);
            spawnParticles(slotMeshes[i].position, 0x4ade80, 6);
        }
    });
    playSfx('harvest'); update3dHud("Pertumbuhan dipercepat! Klik sayur berbintang emas untuk panen.");
}
function actionSprayPests() {
    let n = 0; g3d.slots.forEach((s, i) => { if (s.hasPest) { interactWithSlot(i); n++; } });
    if (!n) showToast("Kebun bersih, tidak ada hama.", "🌿");
}
function actionHarvestAllReady() {
    let n = 0; g3d.slots.forEach((s, i) => { if (s.seed && !s.hasPest && s.stage >= 3 && g3d.plateItems.length < 4) { interactWithSlot(i); n++; } });
    if (!n) showToast("Belum ada sayur siap panen (bintang emas) atau piring penuh.", "✂️");
}
function actionServeNpc() {
    moveRobotTo(3.2, 1.3); robotHopVel = 0.15;
    if (!g3d.plateItems.length) { playSfx('error'); return showToast("Piring kasir masih kosong! Panen dulu.", "🍽️"); }
    let sisa = g3d.npcBudget, total = 0, terjual = 0;
    const sorted = [...g3d.plateItems].sort((a, b) => HARGA_SAYUR[a] - HARGA_SAYUR[b]);
    sorted.forEach(id => {
        if (sisa >= HARGA_SAYUR[id]) {
            sisa -= HARGA_SAYUR[id]; total += HARGA_SAYUR[id]; terjual++;
            g3d.counterStock[id] = Math.max(0, g3d.counterStock[id] - 1);
            const idx = g3d.plateItems.indexOf(id); if (idx !== -1) g3d.plateItems.splice(idx, 1);
        }
    });
    if (!terjual) { playSfx('error'); return showToast("Anggaran NPC tidak cukup untuk sayur di piring.", "🪙"); }
    const earned = Math.round(total * (g3d.upgrades.uv ? 1.3 : 1) * (1 + (g3d.combo - 1) * 0.2));
    g3d.coins += earned; g3d.combo = Math.min(5, g3d.combo + 1); g3d.level = 1 + Math.floor(g3d.coins / 25000);
    rebuildPlates();
    const cPos = new THREE.Vector3(4.5, 1.5, -0.5);
    spawnParticles(cPos, 0xfbbf24, 20); spawnRippleRing(new THREE.Vector3(4.5, 0.06, -0.5), 0xfbbf24, 3.6);
    spawnFloatingText3D(cPos, `+Rp${earned.toLocaleString('id-ID')}`, '#d97706');
    playSfx('coin');
    showToast(`Terjual ${terjual} pack! +Rp${earned.toLocaleString('id-ID')} (Combo x${g3d.combo})`, "🪙");
    spawnNewNpc(); update3dHud();
}

function cycleLightingMode() {
    playSfx('click');
    const m = ['day', 'sunset', 'uv']; g3d.lightMode = m[(m.indexOf(g3d.lightMode) + 1) % 3];
    const btn = document.getElementById('lightModeBtn');
    if (g3d.lightMode === 'day') {
        btn.innerText = '☀️ Siang Cerah'; scene.background.setHex(0xdcfce7); winGlassMat.color.setHex(0xbae6fd);
        dirLight.intensity = 1.3; uvLightGroup.visible = g3d.upgrades.uv;
        lightBeams.forEach(b => { b.material.color.setHex(0xfef08a); b.material.opacity = 0.08; });
    } else if (g3d.lightMode === 'sunset') {
        btn.innerText = '🌅 Sore Emas'; scene.background.setHex(0xffedd5); winGlassMat.color.setHex(0xfdba74);
        dirLight.intensity = 0.9; uvLightGroup.visible = g3d.upgrades.uv;
        lightBeams.forEach(b => { b.material.color.setHex(0xfb923c); b.material.opacity = 0.14; });
    } else {
        btn.innerText = '🟣 Lampu UV'; scene.background.setHex(0x1e1b4b); winGlassMat.color.setHex(0x4c1d95);
        dirLight.intensity = 0.35; uvLightGroup.visible = true;
        lightBeams.forEach(b => { b.material.color.setHex(0xc084fc); b.material.opacity = 0.18; });
    }
}
function setCameraPreset(p) {
    playSfx('click');
    camLerpActive = true;
    if (p === 'top') { camGoalPos.set(0.5, 14.5, 2.0); camGoalTarget.set(0.5, 0.5, -0.5); }
    else { camGoalPos.set(0.5, 7.2, 10.2); camGoalTarget.set(0.4, 1.1, -0.5); }
}
function toggleDpadVisibility() { document.getElementById('virtualDpad').classList.toggle('hidden'); }
function setVirtualKey(k, v) { keysPressed[k] = v; }
function toggleFullscreen3D() { const w = document.getElementById('game3dArenaWrapper'); document.fullscreenElement ? document.exitFullscreen() : w.requestFullscreen?.(); }
function openUpgradeModal() { document.getElementById('upgModalCoins').innerText = `Rp${g3d.coins.toLocaleString('id-ID')}`; document.getElementById('upgradeModal').classList.remove('hidden'); }
function closeUpgradeModal() { document.getElementById('upgradeModal').classList.add('hidden'); }
function buyUpgrade(type) {
    const cost = type === 'pipes' ? 12000 : type === 'pump' ? 15000 : 20000;
    if (g3d.upgrades[type] || g3d.coins < cost) return showToast("Koin belum cukup atau sudah terpasang!", "🪙");
    g3d.coins -= cost; g3d.upgrades[type] = true;
    if (type === 'pipes') [[-4.8, 1.88, -1.5], [1.6, 1.88, -1.5], [-4.8, 1.88, -0.5], [1.6, 1.88, -0.5]].forEach(([x, y, z]) => { g3d.slots.push({ seed: null, stage: 0, plantGroup: null, hasPest: false, pestGroup: null }); addNetpotSlot(x, y, z, g3d.slots.length - 1); });
    if (type === 'uv') uvLightGroup.visible = true;
    playSfx('coin'); showToast("Upgrade berhasil dipasang!", "✨"); openUpgradeModal(); update3dHud();
}
function update3dHud(msg) {
    if (msg) document.getElementById('g3dStatusText').innerText = msg;
    document.getElementById('g3dCoins').innerText = `Rp${g3d.coins.toLocaleString('id-ID')}`;
    document.getElementById('g3dLevel').innerText = g3d.level;
    document.getElementById('g3dCombo').innerText = `x${g3d.combo}`;
    document.getElementById('g3dPpm').innerText = g3d.ppm;
    document.getElementById('counterPlateText').innerText = `${g3d.plateItems.length}/4`;
}

// ============================================================================
// 4. GAME 2: ARCADE PANEN CEPAT 2D
// ============================================================================
const aCanvas = document.getElementById('arcadeCanvas'), aCtx = aCanvas.getContext('2d');
let arcRun = false, arcAnim = null, arcTimer = null, arcScore = 0, arcTime = 30;
let bX = 325, bTargetX = 325, bDir = 0, falls = [], arcPopups = [];
const POOL = [{ e: "🥬", p: 10, g: true }, { e: "🥗", p: 10, g: true }, { e: "🌿", p: 15, g: true }, { e: "🐛", p: -15, g: false }];

function drawArcadeIdle() {
    aCtx.fillStyle = "#ecfdf5"; aCtx.fillRect(0, 0, 750, 390);
    aCtx.fillStyle = "#064e3b"; aCtx.font = "800 22px Plus Jakarta Sans"; aCtx.textAlign = "center";
    aCtx.fillText("🧺 Klik Mulai untuk Panen Cepat SMANSA!", 375, 195); aCtx.textAlign = "left";
}
function moveBasketDir(d) { bDir = d; }
aCanvas.addEventListener('mousemove', e => { if (!arcRun) return; const r = aCanvas.getBoundingClientRect(); bTargetX = Math.max(10, Math.min(635, (e.clientX - r.left) * (750 / r.width) - 52)); });
aCanvas.addEventListener('touchmove', e => { if (!arcRun || !e.touches[0]) return; e.preventDefault(); const r = aCanvas.getBoundingClientRect(); bTargetX = Math.max(10, Math.min(635, (e.touches[0].clientX - r.left) * (750 / r.width) - 52)); }, { passive: false });

function startArcadeGame() {
    playSfx('click'); arcRun = true; arcScore = 0; arcTime = 30; falls = []; arcPopups = [];
    document.getElementById('arcadeScoreBadge').innerText = `🎯 Skor: 0`;
    document.getElementById('arcadeTimeBadge').innerText = `⏱️ 30d`;
    document.getElementById('arcadeStartBtn').disabled = true;
    clearInterval(arcTimer);
    arcTimer = setInterval(() => {
        arcTime--; document.getElementById('arcadeTimeBadge').innerText = `⏱️ ${arcTime}d`;
        if (arcTime <= 0) { stopArcadeLoop(); document.getElementById('arcadeStartBtn').disabled = false; showToast(`Waktu habis! Skor Panen Cepat: ${arcScore}`, "🏆"); }
    }, 1000);
    arcAnim = requestAnimationFrame(arcadeLoop);
}
function stopArcadeLoop() { arcRun = false; clearInterval(arcTimer); if (arcAnim) cancelAnimationFrame(arcAnim); arcAnim = null; }
function arcadeLoop() {
    if (!arcRun) return;
    const grad = aCtx.createLinearGradient(0, 0, 0, 340);
    grad.addColorStop(0, "#e0f2fe"); grad.addColorStop(1, "#ecfdf5");
    aCtx.fillStyle = grad; aCtx.fillRect(0, 0, 750, 340);
    aCtx.fillStyle = "#065f46"; aCtx.fillRect(0, 340, 750, 50);

    if (bDir) bTargetX = Math.max(10, Math.min(635, bTargetX + bDir * 12));
    bX += (bTargetX - bX) * 0.28;

    if (Math.random() < 0.052) falls.push({ ...POOL[Math.floor(Math.random() * POOL.length)], x: 35 + Math.random() * 680, y: -20, s: 3.3 + Math.random() * 2.1 });
    for (let i = falls.length - 1; i >= 0; i--) {
        const it = falls[i]; it.y += it.s;
        aCtx.font = "30px Plus Jakarta Sans"; aCtx.textAlign = "center"; aCtx.fillText(it.e, it.x, it.y);
        if (it.y >= 310 && it.y <= 350 && it.x >= bX - 10 && it.x <= bX + 115) {
            arcScore = Math.max(0, arcScore + it.p); document.getElementById('arcadeScoreBadge').innerText = `🎯 Skor: ${arcScore}`;
            arcPopups.push({ x: it.x, y: 300, text: it.p > 0 ? `+${it.p}` : `${it.p}`, color: it.g ? '#059669' : '#e11d48', life: 1 });
            playSfx(it.g ? 'harvest' : 'error'); falls.splice(i, 1); continue;
        }
        if (it.y > 400) falls.splice(i, 1);
    }

    for (let i = arcPopups.length - 1; i >= 0; i--) {
        const pop = arcPopups[i]; pop.y -= 1.6; pop.life -= 0.03;
        aCtx.globalAlpha = Math.max(0, pop.life);
        aCtx.fillStyle = pop.color; aCtx.font = "800 18px Plus Jakarta Sans"; aCtx.textAlign = "center";
        aCtx.fillText(pop.text, pop.x, pop.y);
        aCtx.globalAlpha = 1;
        if (pop.life <= 0) arcPopups.splice(i, 1);
    }

    aCtx.fillStyle = "#d97706"; aCtx.beginPath(); aCtx.roundRect(bX, 315, 105, 34, 10); aCtx.fill();
    aCtx.fillStyle = "#fff"; aCtx.font = "800 11px Plus Jakarta Sans"; aCtx.fillText("PANEN SMANSA", bX + 52, 336); aCtx.textAlign = "left";
    arcAnim = requestAnimationFrame(arcadeLoop);
}

// ============================================================================
// 5. GAME 3: DAPUR OLAH SAYUR SEHAT 2D
// ============================================================================
const RECIPES = [
    { id: "salad",   name: "Salad Selada Krispi",   raw: "🥗", dish: "🥗✨", info: "Kaya Serat & Folat! Selada hidroponik tidak pahit sehingga nikmat disajikan mentah dengan saus wijen sangrai." },
    { id: "pakcoy",  name: "Pakcoy Bawang Putih",   raw: "🥬", dish: "🍲✨", info: "Kaya Vitamin K & Kalsium! Tumis singkat 2 menit dengan bawang putih agar batang tetap renyah." },
    { id: "kangkung",name: "Cah Kangkung Segar",    raw: "🌱", dish: "🍛✨", info: "Sumber Zat Besi tinggi! Karena ditanam tanpa tanah, kangkung hidroponik bebas lumpur dan cepat matang." },
    { id: "smoothie",name: "Green Smoothie Samhong",raw: "🌿", dish: "🥤✨", info: "Tinggi Beta-Karoten & Antioksidan! Campurkan Samhong King dengan nanas/pisang untuk minuman energi pelajar." }
];
let activeRecipe = null, cookStep = 0, cookScore = 0;

function renderRecipes() {
    document.getElementById('recipeSelector').innerHTML = RECIPES.map(r => `
        <button onclick="selectRecipe('${r.id}')" class="bg-white hover:bg-emerald-50 hover:-translate-y-1 border-2 border-emerald-100 hover:border-emerald-400 rounded-2xl p-3.5 text-center shadow-sm transition">
            <div class="text-3xl mb-1">${r.raw}</div>
            <p class="text-xs font-extrabold text-emerald-950">${r.name}</p>
        </button>
    `).join('');
}

function selectRecipe(id) {
    playSfx('click'); activeRecipe = RECIPES.find(r => r.id === id); cookStep = 0;
    document.getElementById('cookRecipeTitle').innerText = `Membuat: ${activeRecipe.name}`;
    document.getElementById('cookVisualStage').innerText = activeRecipe.raw;
    document.getElementById('cookInstruction').innerText = "Langkah 1: Klik tombol 'Cuci Bersih' untuk membilas sayuran segar.";
    document.getElementById('cookNutritionNote').classList.add('hidden');
    document.getElementById('cookStep-1').disabled = false;
    document.getElementById('cookStep-2').disabled = true;
    document.getElementById('cookStep-3').disabled = true;
}

function doCookStep(step) {
    if (!activeRecipe || step !== cookStep + 1) return;
    cookStep = step;
    const vis = document.getElementById('cookVisualStage');
    vis.style.transform = "scale(1.25) rotate(-5deg)"; setTimeout(() => vis.style.transform = "scale(1) rotate(0deg)", 240);

    if (step === 1) {
        playSfx('water'); vis.innerText = "💧" + activeRecipe.raw;
        document.getElementById('cookInstruction').innerText = "Bagus! Langkah 2: Klik 'Potong' untuk menyiapkan sayuran.";
        document.getElementById('cookStep-1').disabled = true; document.getElementById('cookStep-2').disabled = false;
    } else if (step === 2) {
        playSfx('click'); vis.innerText = "🔪" + activeRecipe.raw;
        document.getElementById('cookInstruction').innerText = "Mantap! Langkah 3: Klik 'Racik & Sajikan' untuk menyelesaikan hidangan.";
        document.getElementById('cookStep-2').disabled = true; document.getElementById('cookStep-3').disabled = false;
    } else if (step === 3) {
        playSfx('coin'); cookScore += 25;
        document.getElementById('cookScore').innerText = cookScore;
        vis.innerText = activeRecipe.dish;
        document.getElementById('cookInstruction').innerText = `🎉 ${activeRecipe.name} siap disajikan! (+25 Poin Chef)`;
        document.getElementById('cookStep-3').disabled = true;
        const note = document.getElementById('cookNutritionNote');
        note.innerHTML = `<strong>💡 Fakta Gizi:</strong> ${activeRecipe.info}`;
        note.classList.remove('hidden');
    }
}

Object.assign(window, {
    switchGame, setPlayerRole, toggleSound, closeToast,
    cycleLightingMode, setCameraPreset, toggleDpadVisibility, setVirtualKey, toggleFullscreen3D,
    openUpgradeModal, closeUpgradeModal, buyUpgrade,
    select3dSeed, update3dMixLabels, actionPlantNextEmpty, actionFillWater,
    actionTogglePump, actionApplyAbMix, actionGrowPlants, actionSprayPests, actionHarvestAllReady, actionServeNpc,
    startArcadeGame, moveBasketDir, selectRecipe, doCookStep
});

document.addEventListener('DOMContentLoaded', () => {
    initThreeScene();
    renderRecipes();
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) document.getElementById('virtualDpad').classList.remove('hidden');
});