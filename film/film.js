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
        vista: ['ReAlma-Summer-4x3.mp4', 'harbor.jpg', 1920, 1440],
        portrait: ['ReAlma-Summer-9x16.mp4', 'harbor-tall.jpg', 1080, 1920],
        wide: ['ReAlma-Summer-16x9.mp4', 'harbor.jpg', 1920, 1080],
        tall: ['ReAlma-Summer-4x5.mp4', 'harbor-tall.jpg', 1080, 1350],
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
        filmLight(time);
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
        const at = movie.ended ? 23.95 : movie.currentTime;
        const playing = !movie.paused && !movie.ended;
        const resume = Math.min(23.95, at);
        const textTrack = [...movie.textTracks].find(track => track.mode === 'showing');
        const language = textTrack?.language;
        const id = ++version;
        view = mode;
        document.documentElement.dataset.view = mode;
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

    const theatre = get('film');
    const allViews = Array.from(theatre.querySelectorAll('.view'));
    const viewCount = allViews.length;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const keep = get('still');
    const full = get('expand');
    const credits = get('song-panel');
    let current = 0;
    let cover = 0;
    let pinned = reduce.matches;
    let onScreen = true;
    let visit, quietTimer;
    const titleButton = (element, label) => {
        element.title = label;
        element.setAttribute('aria-label', label);
    };

    function populate(index) {
        const picture = allViews[index];
        const source = picture.querySelector('source[data-srcset]');
        const image = picture.querySelector('img');
        if (source && !source.srcset) source.srcset = source.dataset.srcset;
        if (!image.hasAttribute('src') && image.dataset.src) image.src = image.dataset.src;
        return image;
    }
    function reveal(index) {
        const image = populate(index);
        current = index;
        const show = () => {
            if (index !== current) return;
            for (const picture of allViews) picture.classList.toggle('present', picture === allViews[index]);
            theatre.dataset.sky = String(index);
            get('view-id').textContent = String(index + 1).padStart(2, '0');
            get('view-name').textContent = allViews[index].dataset.name;
            theatre.style.setProperty('--through', String((index + 1) / viewCount));
        };
        // Never dissolve the last visible scene into an unloaded image.
        if (image.complete && image.naturalWidth) show();
        else image.addEventListener('load', show, { once: true });
    }
    function rotateCover(next) {
        clearTimeout(visit);
        if (theatre.dataset.state !== 'ready') return;
        cover = (next + viewCount) % viewCount;
        reveal(cover);
        if (pinned || !onScreen || document.hidden) return;
        populate((cover + 1) % viewCount);
        visit = setTimeout(() => rotateCover(cover + 1), 4600);
    }
    function setPinned(value) {
        pinned = value;
        keep.setAttribute('aria-pressed', String(pinned));
        titleButton(keep, pinned ? t('恢复自动换景', 'Resume scene changes') : t('定格风景', 'Hold this view'));
        rotateCover(cover);
        wind();
    }
    get('prev').addEventListener('click', () => rotateCover(cover - 1));
    get('next').addEventListener('click', () => rotateCover(cover + 1));
    keep.addEventListener('click', () => setPinned(!pinned));
    reduce.addEventListener?.('change', () => setPinned(reduce.matches));

    // Outside the safe crop range, fill any unused space with the matching scene.
    function sceneAt(time) {
        if (time < 3.1) return 2;
        if (time < 6.2) return 1;
        if (time < 9.3) return 3;
        if (time < 12.4) return 1;
        if (time < 16.533) return 0;
        return 4;
    }
    function filmLight(time) {
        get('line-time').style.setProperty('--time', String(Math.min(1, time / 24)));
        if (theatre.dataset.state === 'ready') return;
        const index = sceneAt(time);
        if (current !== index) reveal(index);
    }
    function expanded(value) {
        theatre.toggleAttribute('data-expanded', value);
        credits.setAttribute('aria-expanded', String(value));
        titleButton(credits, value ? t('收起 Suno 播放器', 'Collapse Suno player') : t('展开 Suno 播放器', 'Expand Suno player'));
    }
    credits.addEventListener('click', () => {
        if (ambient) {
            rewindSong();
            return;
        }
        expanded(!theatre.hasAttribute('data-expanded'));
    });
    document.addEventListener('pointerdown', event => {
        if (theatre.hasAttribute('data-expanded') && !credits.contains(event.target) && !get('soundtrack').contains(event.target)) expanded(false);
    });
    function wake() {
        if (!theatre.hasAttribute('data-quiet') && theatre.dataset.state !== 'playing') return;
        clearTimeout(quietTimer);
        theatre.removeAttribute('data-quiet');
        if (theatre.dataset.state === 'playing')
            quietTimer = setTimeout(() => {
                if (theatre.dataset.state === 'playing') theatre.setAttribute('data-quiet', '');
            }, 1850);
    }
    for (const kind of ['pointerdown', 'pointermove', 'focusin', 'keydown']) theatre.addEventListener(kind, wake, { passive: true });

    function focusScreen() {
        // A partially scrolled page should still open on the complete picture.
        if (!document.fullscreenElement && Math.abs(theatre.getBoundingClientRect().top) > 1) theatre.scrollIntoView?.({ block: 'start', behavior: 'instant' });
    }
    function fullscreenLabel() {
        const active = document.fullscreenElement === theatre || theatre.classList.contains('wide-open');
        full.setAttribute('aria-pressed', String(active));
        titleButton(full, active ? t('退出全屏', 'Exit full screen') : t('全屏放映', 'Full screen'));
    }
    full.addEventListener('click', async () => {
        if (document.fullscreenElement === theatre) {
            await document.exitFullscreen();
        } else if (theatre.classList.contains('wide-open')) {
            theatre.classList.remove('wide-open');
        } else {
            try {
                await theatre.requestFullscreen();
            } catch {
                // iPhone browsers and embedded previews may not expose the API.
                theatre.classList.add('wide-open');
            }
        }
        fullscreenLabel();
    });
    document.addEventListener('fullscreenchange', () => {
        fullscreenLabel();
        if (!document.fullscreenElement) focusScreen();
    });
    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        if (theatre.hasAttribute('data-expanded')) {
            expanded(false);
            credits.focus();
            return;
        }
        theatre.classList.remove('wide-open');
        fullscreenLabel();
    });

    function refreshView() {
        clearTimeout(visit);
        if (theatre.dataset.state === 'ready' && onScreen && !document.hidden) rotateCover(cover);
        wind();
    }
    document.addEventListener('visibilitychange', refreshView);
    if ('IntersectionObserver' in window) {
        const inView = new IntersectionObserver(entries => {
            onScreen = entries[0].isIntersecting;
            refreshView();
        });
        inView.observe(theatre);
    }

    // Sparse wind-blown petals on the title screen only. Draw at half the
    // refresh rate and stop the canvas completely while the film runs.
    const breeze = get('breeze');
    const ctx = window.CanvasRenderingContext2D ? breeze.getContext('2d') : null;
    const petals = Array.from({ length: 14 }, (_, i) => ({
        seed: (i * 0.618) % 1,
        depth: (i * 0.414 + 0.3) % 1,
        phase: i * 2.77,
    }));
    let animation,
        last = 0;
    function gust(time) {
        animation = requestAnimationFrame(gust);
        if (time - last < 32) return;
        last = time;
        const w = breeze.width,
            h = breeze.height,
            seconds = time * 0.001;
        ctx.clearRect(0, 0, w, h);
        for (const p of petals) {
            if (w < h && p.depth > 0.66) continue;
            const cycle = (seconds * (0.034 + 0.044 * p.depth) + p.seed) % 1;
            const x = w * (1.08 - 1.18 * cycle);
            const y = h * (0.38 + 0.46 * p.seed + 0.13 * cycle) + Math.cos(seconds * 1.23 + p.phase) * 19 + Math.sin(cycle * 11) * h * 0.065;
            const size = Math.min(w, h) * (0.0034 + Math.pow(p.depth, 2) * 0.0081);
            const twist = p.phase + seconds * (0.9 + p.depth * 1.3);
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(0.21 + Math.sin(twist) * 0.85);
            ctx.scale(size, size * (0.12 + Math.abs(Math.cos(twist * 0.83)) * 0.88));
            ctx.globalAlpha = (0.49 + 0.48 * p.depth) * Math.min(1, cycle * 9, (1 - cycle) * 9);
            ctx.fillStyle = p.depth > 0.28 ? '#ffdf5f' : '#fffbe0';
            ctx.beginPath();
            ctx.moveTo(-1, 0);
            ctx.quadraticCurveTo(0.1, -0.82, 1.2, 0.26);
            ctx.quadraticCurveTo(0.05, 0.5, -1, 0);
            ctx.fill();
            ctx.restore();
        }
    }
    function wind() {
        if (!ctx) return;
        cancelAnimationFrame(animation);
        if (theatre.dataset.state !== 'ready' || document.hidden || !onScreen || pinned || reduce.matches) return;
        const scale = Math.min(1.5, window.devicePixelRatio || 1);
        breeze.width = theatre.clientWidth * scale;
        breeze.height = theatre.clientHeight * scale;
        animation = requestAnimationFrame(gust);
    }
    window.addEventListener('resize', wind, { passive: true });
    setPinned(pinned);

    // The Suno button controls playback when connected. We cannot inspect
    // the cross-origin document. A pointer press transfers focus to the frame.
    // Release that focus after the gesture so the next press can cue a pause.
    const hint = get('score-hint');
    const invitation = hint.textContent;
    const reset = get('rewind');
    let suno = get('player-template').content.firstElementChild.cloneNode(false);
    const trackLength = 25000;
    let phase = 'ready';
    let spent = 0;
    let began = 0;
    let cueTimer, releaseTimer, endTimer, previewWatch;
    let tabUntil = 0;
    let handling = false;

    // A missing third-party control must not leave a blank circle. Only the
    // chosen sound source is interactive. Never start the local track by itself.
    const record = get('record');
    const local = get('ambient');
    const alternate = get('effects');
    const connecting = get('connecting');
    const retry = get('retry');
    let waiting = false;
    let ambient = false;
    let loadTimeout;
    let scaleMismatch = false;

    function showTransport() {
        const pending = waiting && !ambient;
        theatre.toggleAttribute('data-pending', pending);
        theatre.toggleAttribute('data-ambient', ambient);
        local.hidden = !ambient;
        connecting.hidden = !pending;
        retry.hidden = !ambient;
        record.hidden = ambient;
        record.inert = pending;
        const label = ambient ? t('环境音播放', 'Play with effects') : pending ? t('连接配乐中', 'Loading music') : invitation;
        if (phase === 'ready') hint.textContent = label;
        else if (ambient && phase === 'preview') hint.textContent = label;
        const action =
            phase === 'playing' ? t('暂停', 'Pause') : phase === 'paused' ? t('继续播放', 'Resume') : phase === 'finished' ? t('重播', 'Replay') : label;
        titleButton(local, action);
        if (ambient) titleButton(credits, t('重新连接 Suno 配乐', 'Reconnect Suno music'));
        get('soundtrack').setAttribute(
            'aria-label',
            ambient ? t('播放或暂停环境音版', 'Play or pause with sound effects') : t('播放或暂停影片和配乐', 'Play or pause the film with music')
        );
    }
    function useEffects() {
        clearTimeout(loadTimeout);
        clearTimeout(cueTimer);
        clearTimeout(releaseTimer);
        clearTimeout(endTimer);
        handling = false;
        waiting = false;
        ambient = true;
        expanded(false);
        suno.remove();
        showTransport();
    }
    function prepareMusic() {
        clearTimeout(loadTimeout);
        ambient = false;
        waiting = true;
        movie.muted = true;
        expanded(false);
        const target = suno;
        const fallback = () => {
            if (target === suno && waiting) useEffects();
        };
        target.addEventListener(
            'load',
            () => {
                if (target !== suno || !waiting) return;
                clearTimeout(loadTimeout);
                waiting = false;
                showTransport();
            },
            { once: true }
        );
        target.addEventListener('error', fallback, { once: true });
        target.addEventListener('focus', scheduleCue);
        showTransport();
        if (scaleMismatch || navigator.onLine === false) return useEffects();
        loadTimeout = setTimeout(fallback, 6500);
        record.replaceChildren(target);
    }
    local.addEventListener('click', () => {
        if (ambient) {
            movie.muted = false;
            togglePicture();
        }
    });
    alternate.addEventListener('click', () => {
        useEffects();
        movie.muted = false;
        togglePicture();
    });
    // In a device preview some browsers assign different pixel scales to the
    // outer page and embedded frames. A mismatched frame clips the play key.
    // Test only our own layout and keep the link to the track available.
    if ('ResizeObserver' in window) {
        const sizeCheck = new ResizeObserver(([entry]) => {
            const width = entry.contentRect.width;
            const pixels = entry.devicePixelContentBoxSize?.[0]?.inlineSize;
            if (!width || !pixels) return;
            const previous = scaleMismatch;
            scaleMismatch = Math.abs(pixels / (width * window.devicePixelRatio) - 1) > 0.12;
            if (phase !== 'ready') return;
            if (scaleMismatch && !ambient) useEffects();
            else if (previous && !scaleMismatch && ambient) rewindSong();
        });
        sizeCheck.observe(theatre);
    }

    reset.hidden = false;
    movie.muted = true;
    state('ready', invitation);

    function state(next, text) {
        phase = next;
        frame.dataset.state = next;
        theatre.dataset.state = next;
        hint.textContent = text;
        if (next !== 'ready') expanded(false);
        showTransport();
        wake();
        refreshView();
        if (next !== 'ready') filmLight(movie.currentTime);
    }
    function rewindSong() {
        clearTimeout(cueTimer);
        clearTimeout(releaseTimer);
        clearTimeout(endTimer);
        handling = false;
        spent = 0;
        suno = suno.cloneNode(false);
        prepareMusic();
    }
    function rewind() {
        focusScreen();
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
        state('finished', t('重播', 'Replay'));
        update();
        subtitle();
    }
    function togglePicture() {
        if (phase === 'playing') {
            clearTimeout(endTimer);
            spent += performance.now() - began;
            movie.pause();
            state('paused', t('继续播放', 'Resume'));
            return;
        }
        if (phase !== 'paused') {
            spent = 0;
            movie.currentTime = 0;
        }
        focusScreen();
        began = performance.now();
        state('playing', t('暂停', 'Pause'));
        if (!movie.ended || spent === 0) play();
        if (!ambient) endTimer = setTimeout(finish, Math.max(0, trackLength - spent));
    }
    function scheduleCue() {
        if (handling || ambient || waiting) return;
        clearTimeout(cueTimer);
        cueTimer = setTimeout(() => {
            if (document.hidden || document.activeElement !== suno || handling) return;
            if (performance.now() < tabUntil) {
                if (phase === 'ready') expanded(true);
                return;
            }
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
    prepareMusic();
    window.addEventListener('pageshow', watchPreview);
    window.addEventListener('pagehide', () => clearInterval(previewWatch));
    document.addEventListener('visibilitychange', watchPreview);
    reset.addEventListener('click', rewind);
    // A chapter is a still preview. Starting an unrelated timeline under a
    // running song would put the two out of sync. The next play starts at 0.
    function preview(at) {
        clearTimeout(cueTimer);
        if (!ambient && (phase === 'playing' || phase === 'paused')) rewindSong();
        movie.pause();
        movie.currentTime = at;
        state('preview', t('从头播放', 'Play from start'));
        update();
        subtitle();
    }

    function playbackFailed() {
        // Stop the take as well when the browser cannot play this cut.
        if (!ambient && (phase === 'playing' || phase === 'paused')) rewindSong();
        movie.pause();
        state('ready', invitation);
        feedback(t('视频暂时无法载入，请直接下载 MP4。', 'The video could not load. Please download the MP4.'));
    }
    movie.addEventListener('playing', () => feedback());
    movie.addEventListener('ended', () => {
        if (ambient) state('finished', t('重播', 'Replay'));
        update();
    });
    movie.addEventListener('error', playbackFailed);
    for (const event of ['timeupdate', 'seeked', 'loadeddata']) movie.addEventListener(event, update);
    const phone = matchMedia('(max-aspect-ratio: 4/5)');
    const tablet = matchMedia('(max-aspect-ratio: 1/1)');
    const modes = ['fit', 'wide', 'tall', 'portrait'];
    let chosen = 'fit';
    function select(mode) {
        chosen = mode;
        for (const id of modes) get(id).setAttribute('aria-pressed', String(id === chosen));
        const automatic = phone.matches ? 'portrait' : tablet.matches ? 'tall' : 'vista';
        setView(chosen === 'fit' ? automatic : chosen);
    }
    // Coalesce media-query changes during rotation into one source change.
    function autoFit() {
        if (chosen === 'fit') select('fit');
    }
    for (const media of [phone, tablet]) media.addEventListener?.('change', autoFit);
    for (const id of modes) get(id).addEventListener('click', () => select(id));
    for (const button of stops)
        button.addEventListener('click', () => {
            preview(Number(button.dataset.at));
            theatre.scrollIntoView?.({ block: 'start', behavior: reduce.matches ? 'instant' : 'smooth' });
        });
    window.addEventListener('resize', update, { passive: true });
    const query = new URLSearchParams(location.search).get('view');
    const views = { '16x9': 'wide', '4x5': 'tall', '9x16': 'portrait' };
    select(Object.hasOwn(views, query) ? views[query] : 'fit');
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
