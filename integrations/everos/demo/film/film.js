'use strict';

// The film, effects and captions are local. Music stays in the official Suno player.
(() => {
    const get = id => document.getElementById(id);
    const locale = document.documentElement.lang;
    const t = (zh, en) => (locale === 'en' ? en : zh);
    const movie = get('movie');
    const frame = get('screen');
    const start = get('start');
    const message = get('feedback');
    const stops = Array.from(document.querySelectorAll('[data-at]'));
    const rail = document.querySelector('.lineup');
    const formats = {
        wide: ['ReAlma-16x9.mp4', 'poster-16x9.jpg', 1920, 1080],
        tall: ['ReAlma-X-4x5.mp4', 'poster-4x5.jpg', 1080, 1350],
    };
    let view = '';
    let version = 0;
    function idle(value) {
        frame.toggleAttribute('data-idle', value);
        movie.controls = !value;
        start.hidden = !value;
    }
    function feedback(text = '') {
        message.textContent = text;
        message.hidden = !text;
    }
    async function play() {
        const original = version;
        idle(false);
        feedback();
        try {
            await movie.play();
        } catch (error) {
            if (original !== version || error.name === 'AbortError') return;
            if (movie.paused) idle(true);
            feedback(t('无法播放时，可以下载下方的 MP4。', 'If playback fails, download the MP4 below.'));
        }
    }
    function update() {
        const time = movie.currentTime;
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
        idle(!resume && !playing);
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
    // The official frame is cross-origin. Focus can cue the picture once,
    // but it cannot tell us whether Suno is playing, paused or buffering.
    const hint = get('score-hint');
    const invitation = hint.textContent;
    const reset = get('rewind');
    let suno = get('suno');
    let paired = false;
    let launchTimer, endTimer, focusCheck;
    reset.hidden = false;

    // Nested previews can move focus straight from the outer page to
    // Suno, skipping this window's blur. Only watch a visible nested player.
    function watchPreview() {
        clearInterval(focusCheck);
        if (window === window.top || document.hidden || paired) return;
        focusCheck = setInterval(() => {
            if (document.activeElement !== suno) return;
            clearInterval(focusCheck);
            followSuno();
        }, 140);
    }
    window.addEventListener('pageshow', watchPreview);
    window.addEventListener('pagehide', () => clearInterval(focusCheck));
    document.addEventListener('visibilitychange', watchPreview);
    function resetSong() {
        clearTimeout(launchTimer);
        clearTimeout(endTimer);
        paired = false;
        // Replacing the frame also stops the embed's automatic repeat.
        const fresh = suno.cloneNode(false);
        suno.replaceWith(fresh);
        suno = fresh;
        suno.addEventListener('focus', followSuno);
        hint.textContent = invitation;
        watchPreview();
    }
    function followSuno() {
        if (paired) return;
        clearTimeout(launchTimer);
        launchTimer = setTimeout(() => {
            if (document.activeElement !== suno || document.hidden || paired) return;
            clearInterval(focusCheck);
            paired = true;
            movie.muted = true;
            movie.currentTime = 0;
            play();
            hint.textContent = t('音乐和画面需分别暂停', 'Pause film and song separately');
            // The 24 s picture ends on a still. Allow the tail of the 25 s
            // track, even if the viewer pauses or scrubs the video.
            endTimer = setTimeout(resetSong, 25000);
        }, 90);
    }
    function rewind() {
        resetSong();
        movie.pause();
        movie.muted = false;
        movie.load();
        idle(true);
        feedback();
        update();
        subtitle();
    }
    window.addEventListener('blur', followSuno);
    suno.addEventListener('focus', followSuno);
    reset.addEventListener('click', rewind);
    start.addEventListener('click', () => {
        movie.currentTime = 0;
        movie.muted = paired;
        play();
    });

    movie.addEventListener('playing', () => {
        idle(false);
        feedback();
    });
    movie.addEventListener('ended', () => idle(true));
    movie.addEventListener('error', () => {
        idle(true);
        feedback(t('视频暂时无法载入，请直接下载 MP4。', 'The video could not load. Please download the MP4.'));
    });
    for (const event of ['timeupdate', 'seeked', 'loadeddata']) movie.addEventListener(event, update);
    for (const mode of Object.keys(formats)) get(mode).addEventListener('click', () => setView(mode));
    for (const button of stops)
        button.addEventListener('click', () => {
            movie.currentTime = Number(button.dataset.at);
            play();
        });
    window.addEventListener('resize', update, { passive: true });
    const query = new URLSearchParams(location.search).get('view');
    setView(query === '4x5' || (query !== '16x9' && matchMedia('(max-width: 620px)').matches) ? 'tall' : 'wide');
    // A shared timestamp opens on a paused frame. Audio always starts with a click.
    const seekTo = Number(new URLSearchParams(location.search).get('t'));
    if (Number.isFinite(seekTo) && seekTo > 0 && seekTo < 24) {
        const id = version;
        const seek = () => {
            if (version !== id || !movie.paused) return;
            movie.currentTime = seekTo;
            idle(false);
            update();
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
