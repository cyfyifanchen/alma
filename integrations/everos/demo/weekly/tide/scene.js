'use strict';
(() => {
    const scene = document.querySelector('.scene');
    const music = document.getElementById('music'),
        score = document.getElementById('score');
    const menu = document.querySelector('.menu'),
        links = document.getElementById('nav-mobile');
    const enter = document.getElementById('unveil'),
        leave = document.getElementById('leave-art');
    const hint = document.getElementById('hint');
    let clear;
    function message(s) {
        hint.textContent = s;
        clearTimeout(clear);
        clear = setTimeout(() => (hint.textContent = ''), 2700);
    }
    function toggleMenu(show) {
        links.hidden = !show;
        menu.setAttribute('aria-label', show ? '关闭导航' : '打开导航');
        menu.setAttribute('aria-expanded', String(show));
    }
    menu.onclick = () => toggleMenu(links.hidden);
    document.addEventListener('click', e => {
        if (!menu.contains(e.target)) toggleMenu(false);
    });
    document.addEventListener('focusin', e => {
        if (!menu.contains(e.target) && !links.contains(e.target)) toggleMenu(false);
    });
    function bare(on) {
        scene.classList.toggle('clean', on);
        leave.hidden = !on;
        if (on) scene.scrollIntoView({ behavior: 'instant' });
        (on ? leave : enter).focus({ preventScroll: true });
    }
    enter.onclick = () => bare(true);
    leave.onclick = () => bare(false);
    document.addEventListener('keydown', e => {
        if (e.key !== 'Escape') return;
        if (!links.hidden) {
            toggleMenu(false);
            menu.focus();
        }
        if (!leave.hidden) bare(false);
    });
    window.addEventListener('hashchange', () => {
        if (!leave.hidden) bare(false);
    });
    function updateSound() {
        music.setAttribute('aria-pressed', String(!score.paused));
        music.setAttribute('aria-label', (score.paused ? '播放' : '暂停') + '原声《云开那一刻》');
        music.querySelector('.track-label').textContent = score.paused ? '听原声' : '暂停原声';
    }
    music.onclick = () => {
        if (!score.paused) {
            score.pause();
            return;
        }
        score
            .play()
            .then(() => message('原声《云开那一刻》'))
            .catch(() => message('原声暂时无法播放，请稍后重试'));
    };
    for (const e of ['play', 'pause', 'ended']) score.addEventListener(e, updateSound);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) score.pause();
    });
    window.addEventListener('pagehide', () => score.pause());

    // Water glints follow the artwork, even when object-fit crops a narrow viewport.
    const canvas = document.getElementById('air'),
        ctx = canvas.getContext('2d');
    const photo = scene.querySelector('picture img'),
        control = document.getElementById('air-control');
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    let active = !calm.matches && !(navigator.connection && navigator.connection.saveData),
        visible = true;
    let w,
        h,
        iw,
        ih,
        ox,
        oy,
        dpr,
        tall,
        raf,
        lastTime = 0,
        clock = 0;
    let seed = 821;
    function rand() {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
    }
    const glints = Array.from({ length: 102 }, () => [rand(), rand(), rand(), rand()]);
    const gust = Array.from({ length: 9 }, () => [rand(), rand(), rand(), rand()]);
    const touches = [];
    function fit() {
        const r = scene.getBoundingClientRect();
        w = r.width;
        h = r.height;
        dpr = Math.min(window.devicePixelRatio || 1, 1.75);
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        tall = matchMedia('(max-aspect-ratio: 9/10)').matches;
        const ratio = photo.naturalWidth ? photo.naturalWidth / photo.naturalHeight : tall ? 9 / 16 : 16 / 9;
        iw = Math.max(w, h * ratio);
        ih = iw / ratio;
        const pos = getComputedStyle(photo)
            .objectPosition.split(' ')
            .map(x => parseFloat(x) * 0.01);
        ox = (w - iw) * pos[0];
        oy = (h - ih) * pos[1];
    }
    // Expanding ellipses approximate the low viewing angle over a shallow puddle.
    function ripple(x, y, age, size) {
        if (age < 0 || age >= 1) return;
        ctx.lineWidth = 0.85;
        ctx.strokeStyle = 'white';
        for (let ring = 0; ring < 3; ring++) {
            const a = age - ring * 0.125;
            if (a <= 0) continue;
            ctx.globalAlpha = Math.sin(Math.pow(a, 0.67) * Math.PI) * (0.54 - ring * 0.09);
            const radius = (1 - (1 - a) ** 1.7) * size;
            ctx.beginPath();
            ctx.ellipse(x, y, radius, radius * 0.165, 0, 0, 2 * Math.PI);
            ctx.stroke();
        }
    }
    scene.addEventListener('pointerdown', e => {
        if (!active || e.target.closest('a,button') || !w) return;
        const rect = scene.getBoundingClientRect();
        const x = e.clientX - rect.left,
            y = e.clientY - rect.top;
        if (y > oy + ih * 0.66) {
            touches.push([x, y, clock]);
            if (touches.length > 9) touches.shift();
        }
    });
    function frame(now) {
        raf = requestAnimationFrame(frame);
        if (now - lastTime < 1000 / 32) return;
        clock += Math.min(70, now - lastTime) * 0.001;
        lastTime = now;
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = 'white';
        for (const [x, y, z, s] of glints) {
            const k = 0.5 + 0.5 * Math.sin(clock * (2 + z * 2.4) + s * 60);
            if (k < 0.72) continue;
            const xx = ox + iw * (0.03 + x * (tall ? 0.57 : 0.63) - y * 0.21);
            const yy = oy + ih * ((tall ? 0.67 : 0.673) + y * (tall ? 0.066 : 0.103)) + Math.sin(clock * 1.6 + z * 63);
            const size = Math.max(0.56, Math.min(iw, 1700) * 0.0019 * (0.5 + z));
            ctx.globalAlpha = ((k - 0.72) / 0.28) ** 1.9;
            ctx.fillRect(xx, yy, size * 1.8, 1.3);
            if (s > 0.8 && k > 0.85) ctx.fillRect(xx + size * 0.76, yy - size * 0.6, 1.1, size * 1.6);
        }
        const rings = tall
            ? [
                  [0.34, 0.82],
                  [0.68, 0.799],
                  [0.48, 0.868],
              ]
            : [
                  [0.591, 0.932],
                  [0.77, 0.847],
                  [0.5, 0.892],
              ];
        rings.forEach(([x, y], i) => ripple(ox + iw * x, oy + ih * y, ((clock + i * 2) % 6) / 2.6, iw * 0.049));
        for (const [x, y, at] of touches) ripple(x, y, (clock - at) / 1.45, Math.min(76, w * 0.115));
        while (touches.length && touches[0][2] < clock - 1.5) touches.shift();
        for (const [x, y, z, s] of gust) {
            const a = (clock * (0.042 + z * 0.025) + x) % 1;
            const left = w * (1.13 - a * 0.86) + Math.cos(3 * clock * z + s * 9) * 23;
            const top = h * (0.16 + 0.47 * y + a * 0.28) + Math.sin(a * 17 + s * 34) * 24;
            ctx.save();
            ctx.translate(left, top);
            ctx.rotate(-a * 8 + z * 6 + Math.sin(clock + s * 12));
            ctx.scale((0.14 + 0.86 * Math.abs(Math.cos(clock * 1.6 + s * 33))) * (z + 0.32), z + 0.28);
            ctx.fillStyle = s > 0.5 ? '#ffd7de' : '#fc9cb7';
            ctx.globalAlpha = 0.86 * Math.sin(Math.PI * a);
            ctx.beginPath();
            ctx.moveTo(-6, 0);
            ctx.quadraticCurveTo(-1, -4, 6, 0);
            ctx.quadraticCurveTo(-2, 4, -6, 0);
            ctx.fill();
            ctx.restore();
        }
    }
    function refresh() {
        cancelAnimationFrame(raf);
        const run = active && visible && !document.hidden && !document.querySelector('dialog[open]');
        if (run) {
            if (!w) fit();
            lastTime = performance.now();
            raf = requestAnimationFrame(frame);
        } else if (!active) ctx.clearRect(0, 0, w, h);
        control.setAttribute('aria-pressed', String(active));
        control.setAttribute('aria-label', active ? '暂停水光和花瓣' : '开启水光和花瓣');
        control.querySelector('svg').innerHTML = active
            ? '<path d="M8 5v14M16 5v14"/>'
            : '<path d="M3 8h11a3 3 0 1 0-2.83-4M3 12h15a3 3 0 1 1-2.83 4M3 16h4a3 3 0 1 1-2.83 4"/>';
    }
    control.onclick = () => {
        active = !active;
        refresh();
    };
    calm.addEventListener('change', () => {
        active = !calm.matches;
        refresh();
    });
    photo.addEventListener('load', fit);
    new ResizeObserver(fit).observe(scene);
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        refresh();
    }).observe(scene);
    const watching = new MutationObserver(refresh);
    for (const el of document.querySelectorAll('dialog')) watching.observe(el, { attributes: true, attributeFilter: ['open'] });
    document.addEventListener('visibilitychange', refresh);
    fit();
    refresh();
})();
