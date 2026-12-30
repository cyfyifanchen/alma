'use strict';

// The film, effects and captions are local. Music stays in the official Suno player.
(() => {
    const get = id => document.getElementById(id);
    const locale = document.documentElement.lang;
    const t = (zh, en) => (locale === 'en' ? en : zh);
    const movie = get('movie');
    const frame = get('screen');
    const message = get('feedback');
    const stops = Array.from(document.querySelectorAll('[data-at]'));
    const rail = document.querySelector('.lineup');
    const formats = {
        wide: ['ReAlma-16x9.mp4', 'poster-16x9.jpg', 1920, 1080],
        tall: ['ReAlma-X-4x5.mp4', 'poster-4x5.jpg', 1080, 1350],
    };
    let view = '';
    let version = 0;
    function feedback(text = '') {
        message.textContent = text;
        message.hidden = !text;
    }
    async function play() {
        const original = version;
        feedback();
        try {
            await movie.play();
        } catch {
            if (original === version && phase === 'playing') playbackFailed();
        }
    }
    function update() {
        const time = movie.currentTime;
        get('clock').textContent = '00:' + String(Math.min(24, Math.floor(time || 0))).padStart(2, '0');
        const active = stops.filter(button => time >= Number(button.dataset.at) - 0.01).pop() || stops[0];
        for (const button of stops) {
            if (button === active) button.setAttribute('aria-current', 'step');
            else button.removeAttribute('aria-current');
        }
        const from = Number(active.dataset.at);
        const next = stops[stops.indexOf(active) + 1];
        const center = button => {
            if (button === stops[0]) return 0;
            if (button === stops[stops.length - 1]) return rail.clientWidth;
            return button.offsetLeft + button.offsetWidth / 2;
        };
        const fraction = next ? (time - from) / (Number(next.dataset.at) - from) : 0;
        const position = center(active) + (next ? fraction * (center(next) - center(active)) : 0);
        rail.style.setProperty('--progress', Math.max(0, position) + 'px');
    }
    function setView(mode) {
        if (mode === view || !Object.hasOwn(formats, mode)) return;
        const at = movie.ended ? 0 : movie.currentTime;
        const playing = !movie.paused && !movie.ended;
        const resume = Math.min(23.95, at);
        const textTrack = [...movie.textTracks].find(track => track.mode === 'showing');
        const language = textTrack?.language;
        const id = ++version;
        view = mode;
        document.documentElement.dataset.view = mode;
        for (const key of Object.keys(formats)) get(key).setAttribute('aria-pressed', String(mode === key));
        const [src, poster, width, height] = formats[mode];
        movie.pause();
        movie.poster = poster;
        movie.width = width;
        movie.height = height;
        movie.preload = resume > 0 || playing ? 'auto' : 'metadata';
        movie.src = src;
        movie.addEventListener(
            'loadedmetadata',
            () => {
                if (id !== version) return;
                if (resume > 0 && Math.abs(movie.currentTime - resume) > 0.2 && movie.currentTime < 0.25) movie.currentTime = resume;
                update();
            },
            { once: true }
        );
        movie.load();
        if (resume) movie.currentTime = resume;
        for (const track of movie.textTracks) {
            if (track.language === language) track.mode = 'showing';
            else if (locale === 'en' && track.language === 'en' && !language) track.mode = 'hidden';
            else track.mode = 'disabled';
        }
        feedback();
        if (playing) play();
        update();
    }
    // Keep the English translation clear of the terminal commands and credits.
    const translation = get('translation');
    const english = [...movie.textTracks].find(track => track.language === 'en');
    function subtitle() {
        const active = locale === 'en' && english?.mode === 'hidden' && !movie.ended && (!movie.paused || movie.currentTime > 0);
        translation.hidden = !active;
        translation.textContent = active && english.activeCues?.length ? english.activeCues[0].text.replaceAll('\n', ' ') : '';
    }
    if (english) {
        english.addEventListener('cuechange', subtitle);
        movie.textTracks.addEventListener('change', subtitle);
        for (const key of ['playing', 'ended', 'seeked']) movie.addEventListener(key, subtitle);
    }
    // The real Suno button is the only transport. We cannot inspect or control
    // its cross-origin document. A pointer press transfers focus to the frame.
    // Release that focus after the gesture so the next press can cue a pause.
    const hint = get('score-hint');
    const invitation = hint.textContent;
    const reset = get('rewind');
    let suno = get('suno');
    const trackLength = 25000;
    let phase = 'ready';
    let spent = 0;
    let began = 0;
    let cueTimer, releaseTimer, endTimer, previewWatch;
    let tabUntil = 0;
    let handling = false;
    reset.hidden = false;
    movie.muted = true;
    state('ready', invitation);

    function state(next, text) {
        phase = next;
        frame.dataset.state = next;
        hint.textContent = text;
    }
    function rewindSong() {
        clearTimeout(cueTimer);
        clearTimeout(releaseTimer);
        clearTimeout(endTimer);
        handling = false;
        spent = 0;
        const fresh = suno.cloneNode(false);
        suno.replaceWith(fresh);
        suno = fresh;
        suno.addEventListener('focus', scheduleCue);
    }
    function rewind() {
        rewindSong();
        movie.pause();
        movie.load();
        state('ready', invitation);
        feedback();
        update();
        subtitle();
    }
    // Reset only after 25 seconds of play, not 25 seconds of wall time.
    // Suno otherwise loops over the last frame. Keep that frame for replay.
    function finish() {
        if (phase !== 'playing') return;
        rewindSong();
        movie.pause();
        if (movie.readyState && movie.currentTime < 23.95) movie.currentTime = 23.98;
        state('finished', t('点白色播放键重播', 'Press play to watch again'));
        update();
        subtitle();
    }
    function togglePicture() {
        if (phase === 'playing') {
            clearTimeout(endTimer);
            spent += performance.now() - began;
            movie.pause();
            state('paused', t('已暂停 · 点白色键继续', 'Paused · press play to resume'));
            return;
        }
        if (phase !== 'paused') {
            spent = 0;
            movie.currentTime = 0;
        }
        began = performance.now();
        state('playing', t('点同一个键暂停', 'Press the same button to pause'));
        if (!movie.ended || spent === 0) play();
        endTimer = setTimeout(finish, Math.max(0, trackLength - spent));
    }
    function scheduleCue() {
        if (handling) return;
        clearTimeout(cueTimer);
        cueTimer = setTimeout(() => {
            if (document.hidden || document.activeElement !== suno || handling || performance.now() < tabUntil) return;
            handling = true;
            togglePicture();
            releaseTimer = setTimeout(() => {
                if (document.activeElement === suno) suno.blur();
                handling = false;
            }, 90);
        }, 35);
    }
    // Tab navigation is not a play request. Never take focus from someone
    // moving through the controls with the keyboard.
    document.addEventListener('keydown', event => {
        if (event.key === 'Tab') tabUntil = performance.now() + 400;
    });
    // Inside an embedded preview a click can skip the middle window's blur.
    // Only check for a change, never toggle again while focus stays put.
    function watchPreview() {
        clearInterval(previewWatch);
        if (window === window.top || document.hidden) return;
        let previous = null;
        previewWatch = setInterval(() => {
            const current = document.activeElement;
            if (current === suno && current !== previous) scheduleCue();
            previous = current;
        }, 95);
    }
    window.addEventListener('blur', scheduleCue);
    suno.addEventListener('focus', scheduleCue);
    window.addEventListener('pageshow', watchPreview);
    window.addEventListener('pagehide', () => clearInterval(previewWatch));
    document.addEventListener('visibilitychange', watchPreview);
    reset.addEventListener('click', rewind);
    // A chapter is a still preview. Starting an unrelated timeline under a
    // running song would put the two out of sync. The next play starts at 0.
    function preview(at) {
        clearTimeout(cueTimer);
        if (phase === 'playing' || phase === 'paused') rewindSong();
        movie.pause();
        movie.currentTime = at;
        state('preview', t('分镜预览 · 播放时从头开始', 'Still preview · play from the start'));
        update();
        subtitle();
    }

    function playbackFailed() {
        // Stop the take as well when the browser cannot play this cut.
        if (phase === 'playing' || phase === 'paused') rewindSong();
        movie.pause();
        state('ready', invitation);
        feedback(t('视频暂时无法载入，请直接下载 MP4。', 'The video could not load. Please download the MP4.'));
    }
    movie.addEventListener('playing', () => feedback());
    movie.addEventListener('ended', update);
    movie.addEventListener('error', playbackFailed);
    for (const event of ['timeupdate', 'seeked', 'loadeddata']) movie.addEventListener(event, update);
    for (const mode of Object.keys(formats)) get(mode).addEventListener('click', () => setView(mode));
    for (const button of stops) button.addEventListener('click', () => preview(Number(button.dataset.at)));
    window.addEventListener('resize', update, { passive: true });
    const query = new URLSearchParams(location.search).get('view');
    setView(query === '4x5' || (query !== '16x9' && matchMedia('(max-width: 620px)').matches) ? 'tall' : 'wide');
    // A shared timestamp opens on a paused frame. Audio always starts with a click.
    const seekTo = Number(new URLSearchParams(location.search).get('t'));
    if (Number.isFinite(seekTo) && seekTo > 0 && seekTo < 24) {
        const id = version;
        const seek = () => {
            if (version !== id || !movie.paused) return;
            preview(seekTo);
        };
        if (movie.readyState >= 1) seek();
        else movie.addEventListener('loadedmetadata', seek, { once: true });
    }
    const copy = get('copy');
    copy.hidden = false;
    copy.addEventListener('click', async () => {
        const command = get('command');
        try {
            await navigator.clipboard.writeText(command.textContent);
            get('copyStatus').textContent = t('两行命令已复制。', 'Copied both lines.');
        } catch {
            const range = document.createRange();
            range.selectNodeContents(command);
            const selection = getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
            get('copyStatus').textContent = t('已选中两行命令，请手动复制。', 'Both lines are selected. Use Copy.');
        }
    });
})();
