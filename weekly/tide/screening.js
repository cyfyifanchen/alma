'use strict';
(() => {
    const dialog = document.getElementById('film');
    const movie = document.getElementById('weekly-player');
    const score = document.getElementById('score');
    const play = document.getElementById('start-film');
    const save = document.getElementById('weekly-save');
    const formats = [...dialog.querySelectorAll('[data-cut]')];
    const cues = [...dialog.querySelectorAll('.cues button')];
    const entry = document.getElementById('see-film');
    const chapters = document.getElementById('cue-toggle');
    function program(show) {
        dialog.classList.toggle('choosing', show);
        chapters.setAttribute('aria-expanded', String(show));
        chapters.textContent = show ? '收起' : '选段';
    }
    chapters.onclick = () => program(!dialog.classList.contains('choosing'));
    dialog.addEventListener('cancel', event => {
        if (dialog.classList.contains('choosing')) {
            event.preventDefault();
            program(false);
            chapters.focus();
        }
    });
    let intent = 0;
    function resetPoster() {
        movie.controls = false;
        play.hidden = false;
        for (const cue of cues) cue.removeAttribute('aria-current');
    }
    function start(at) {
        if (dialog.classList.contains('choosing')) {
            program(false);
            chapters.focus();
        }
        const id = ++intent;
        score.pause();
        if (typeof at === 'number') movie.currentTime = at;
        if (!play.hidden) movie.muted = false;
        movie.play().catch(() => {
            if (id !== intent || !movie.paused) return;
            resetPoster();
            if (movie.error) play.querySelector('.poster-time').textContent = '加载失败，试试下载短片';
        });
    }
    function change(ratio) {
        if (dialog.dataset.ratio === ratio) return;
        const old = movie.currentTime,
            playing = !movie.paused;
        intent++;
        movie.pause();
        dialog.dataset.ratio = ratio;
        for (const button of formats) button.setAttribute('aria-pressed', String(button.dataset.cut === ratio));
        const file = ratio === '9x16' ? 'weekly-9x16' : 'weekly';
        movie.poster = 'tide/harbor-tall.jpg';
        play.querySelector('.poster-time').textContent = '播放短片　00:24';
        movie.src = file + '.mp4';
        movie.load();
        save.href = movie.src;
        save.download = 'ReAlma-Weekly-B-' + ratio + '.mp4';
        if (old > 0 && old < 23.95) movie.currentTime = old;
        if (playing) start();
    }
    function show(gesture) {
        score.pause();
        change(dialog.dataset.ratio || (innerWidth < 740 && innerHeight / innerWidth > 1.6 ? '9x16' : '4x5'));
        if (!dialog.open) dialog.showModal();
        if (gesture) start();
    }
    entry.addEventListener('click', e => {
        if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
        e.preventDefault();
        history.replaceState(null, '', '#film');
        show(true);
    });
    document.getElementById('dismiss-film').onclick = () => dialog.close();
    for (const link of dialog.querySelectorAll('a[href^="#"]')) link.onclick = () => dialog.close();
    dialog.addEventListener('close', () => {
        // A queued close event must not stop a new playback session.
        if (dialog.open) return;
        intent++;
        movie.pause();
        if (movie.readyState) movie.currentTime = 0;
        program(false);
        resetPoster();
        if (location.hash === '#film') history.replaceState(null, '', location.pathname + location.search);
    });
    play.onclick = () => start();
    movie.addEventListener('click', () => {
        if (!movie.controls) start();
    });
    movie.addEventListener('play', () => {
        if (!dialog.open) {
            movie.pause();
            return;
        }
        play.hidden = true;
        movie.controls = true;
    });
    movie.addEventListener('ended', () => {
        resetPoster();
        if (document.activeElement === movie) play.focus({ preventScroll: true });
    });
    function cuePosition() {
        const current = cues.filter(b => Number(b.dataset.time) <= movie.currentTime).pop();
        for (const b of cues) {
            if (b === current && !movie.ended) b.setAttribute('aria-current', 'true');
            else b.removeAttribute('aria-current');
        }
    }
    movie.addEventListener('timeupdate', cuePosition);
    for (const cue of cues) cue.onclick = () => start(Number(cue.dataset.time));
    for (const button of formats) button.onclick = () => change(button.dataset.cut);
    window.addEventListener('hashchange', () => {
        if (location.hash === '#film') show(false);
        else if (dialog.open) dialog.close();
    });
    if (location.hash === '#film') show(false);
})();
