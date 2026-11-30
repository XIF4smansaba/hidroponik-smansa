// ============================================================================
// UI MOTION ENGINE: Tactile Ripple & Scroll Reveal (Tanpa Hijack Navigasi)
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
    // 1. Efek Ripple (gelombang air) otomatis di semua tombol & link interaktif
    document.addEventListener('pointerdown', (e) => {
        const target = e.target.closest('button, .nav-link, .btn-smooth, .action-btn, .seed-pill, .game-tab-btn, .hud-chip');
        if (!target || target.disabled) return;

        const rect = target.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height) * 1.4;
        const ripple = document.createElement('span');
        ripple.className = 'ui-ripple';
        ripple.style.width = ripple.style.height = `${size}px`;
        ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
        ripple.style.top = `${e.clientY - rect.top - size / 2}px`;

        target.appendChild(ripple);
        setTimeout(() => ripple.remove(), 550);
    });

    // 2. Scroll Reveal halus
    const revealEls = document.querySelectorAll('.reveal-smooth');
    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-shown');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.08 });
        revealEls.forEach(el => observer.observe(el));
    } else {
        revealEls.forEach(el => el.classList.add('is-shown'));
    }
});

    // 3. Efek Ripple (gelombang klik) di semua tombol & link interaktif
    document.addEventListener('pointerdown', (e) => {
        const target = e.target.closest('button, .nav-link, .btn-smooth, .action-btn, .seed-pill, .game-tab-btn, .hud-chip');
        if (!target || target.disabled) return;

        const rect = target.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height) * 1.4;
        const ripple = document.createElement('span');
        ripple.className = 'ui-ripple';
        ripple.style.width = ripple.style.height = `${size}px`;
        ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
        ripple.style.top = `${e.clientY - rect.top - size / 2}px`;

        target.appendChild(ripple);
        setTimeout(() => ripple.remove(), 550);
    });

    // 4. Scroll Reveal halus untuk kartu & section
    const revealEls = document.querySelectorAll('.reveal-smooth');
    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-shown');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.08 });
        revealEls.forEach(el => observer.observe(el));
    } else {
        revealEls.forEach(el => el.classList.add('is-shown'));
    }

    // 5. Scroll Progress Bar di bagian paling atas layar
    const progressBar = document.createElement('div');
    progressBar.className = 'scroll-progress-bar';
    document.body.appendChild(progressBar);

    // 6. Smooth Parallax Scrolling Engine (60 FPS + Lerp Inertia)
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduceMotion) {
        const veggieConfigs = [
            { el: document.querySelector('.veggie-shadow.v1'), speed: 0.22, rot: 0.025, phase: 0 },
            { el: document.querySelector('.veggie-shadow.v2'), speed: -0.28, rot: -0.02, phase: 1.6 },
            { el: document.querySelector('.veggie-shadow.v3'), speed: 0.16, rot: 0.018, phase: 3.1 },
            { el: document.querySelector('.veggie-shadow.v4'), speed: -0.20, rot: -0.025, phase: 4.5 }
        ].filter(item => item.el);

        const heroStatsCol = document.querySelector('.hero-surface .lg\\:col-span-5');
        const heroTextCol = document.querySelector('.hero-surface .lg\\:col-span-7');

        let targetScroll = window.scrollY || 0;
        let smoothScroll = targetScroll;

        window.addEventListener('scroll', () => {
            targetScroll = window.scrollY || 0;
        }, { passive: true });

        function updateParallax(time) {
            smoothScroll += (targetScroll - smoothScroll) * 0.1;
            const t = time * 0.0006;

            // Update garis progres scroll di atas
            const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
            const pct = Math.min(100, Math.max(0, (smoothScroll / maxScroll) * 100));
            progressBar.style.width = `${pct}%`;

            // Parallax multi-layer untuk siluet sayuran di background
            veggieConfigs.forEach(cfg => {
                const floatY = Math.sin(t + cfg.phase) * 12;
                const floatX = Math.cos(t * 0.8 + cfg.phase) * 6;
                const parallaxY = smoothScroll * cfg.speed;
                const angle = (smoothScroll * cfg.rot) + Math.sin(t + cfg.phase) * 4;
                cfg.el.style.transform = `translate3d(${floatX.toFixed(1)}px, ${(parallaxY + floatY).toFixed(1)}px, 0) rotate(${angle.toFixed(2)}deg)`;
            });

            // Parallax kedalaman lembut pada Hero Section (khusus layar desktop agar HP tetap stabil)
            if (window.innerWidth >= 1024) {
                const heroOffset = Math.min(smoothScroll, 500);
                if (heroStatsCol) {
                    heroStatsCol.style.transform = `translate3d(0, ${(heroOffset * -0.045).toFixed(1)}px, 0)`;
                }
                if (heroTextCol) {
                    heroTextCol.style.transform = `translate3d(0, ${(heroOffset * 0.03).toFixed(1)}px, 0)`;
                }
            } else {
                if (heroStatsCol) heroStatsCol.style.transform = '';
                if (heroTextCol) heroTextCol.style.transform = '';
            }

            requestAnimationFrame(updateParallax);
        }

        requestAnimationFrame(updateParallax);
    }
});

// Pastikan halaman tidak stuck transparan jika user klik tombol Back browser
window.addEventListener('pageshow', (e) => {
    if (e.persisted) {
        document.body.classList.remove('page-leaving');
        document.body.classList.add('page-ready');
    }
});
