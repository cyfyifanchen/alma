// The story can be read without loading the embedded Go sample. Once it
// starts, a change in either view selects the same public recording in both.
const story = document.querySelector('#story');
const frame = document.querySelector('#sample');
const tabs = [...document.querySelectorAll('.timeline button')];
const scenes = [...document.querySelectorAll('.still')];
const moments = [...document.querySelectorAll('.moment')];
const chapters = [...document.querySelectorAll('.chapter')];
const next = document.querySelector('#next');
const language = document.querySelector('.language');
const languageURL = new URL(language.href);
language.addEventListener('click', () => {
    languageURL.hash = location.hash;
    language.href = languageURL.href;
});
// Presentation mode is a public layout of the same sections and controls.
const mode = new URL(location.href).searchParams.get('view');
if (mode === 'short') {
    document.documentElement.classList.add('short');
    languageURL.searchParams.set('view', mode);
    language.href = languageURL.href;
    for (const paragraph of document.querySelectorAll('.chapter p')) {
        const end = paragraph.querySelector('span');
        end.textContent = paragraph.dataset.end;
        paragraph.replaceChildren(document.createTextNode(paragraph.dataset.line), end);
    }
}
if (mode === 'focus') {
    document.documentElement.classList.add('focus');
    languageURL.searchParams.set('view', 'focus');
    language.href = languageURL.href;
    for (const a of document.querySelectorAll('.focus-link')) {
        a.textContent = a.dataset.normal;
        a.href = './';
    }
    const method = document.querySelector('#method');
    method.addEventListener('toggle', () => {
        if (!document.querySelector('#film').open) document.querySelector('#compare').scrollIntoView({ block: 'center', behavior: 'instant' });
    });
}

let current = 0;
let pending = null;
let started = false;
const times = tabs.map(tab => tab.dataset.time);
const incoming = times.indexOf(new URL(location.href).searchParams.get('at'));

function show(index) {
    current = index;
    document.getElementById('local-clock').textContent = times[index].slice(0, 2) + ':' + times[index].slice(2);
    story.dataset.moment = String(index);
    chapters.forEach((chapter, i) => {
        chapter.hidden = moments[i].hidden = index !== i;
        scenes[i].classList.toggle('current', index === i);
        tabs[i].setAttribute('aria-pressed', String(index === i));
    });
    next.setAttribute('aria-label', index === tabs.length - 1 ? next.dataset.restart : next.dataset.next);
    const url = new URL(location.href);
    for (const link of [url, languageURL]) {
        if (index) link.searchParams.set('at', times[index]);
        else link.searchParams.delete('at');
    }
    if (url.href !== location.href) history.replaceState(null, '', url);
    language.href = languageURL.href;
    document.querySelector('meta[name="theme-color"]').content = ['#014b9e', '#00578c', '#162559'][index];
}

function select(n) {
    const index = (n + tabs.length) % tabs.length;
    if (index === current) return;
    show(index);
    pending = index;
    if (started) frame.contentWindow.selectCheckIn(index);
}

window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
    const { sample, moment, height } = event.data || {};
    if (sample !== 'alma-everos' || !Number.isInteger(moment) || moment < 0 || moment >= tabs.length) return;
    // Preserve the control's position across changes inside the example.
    const panel = frame.parentElement;
    if (pending !== null) panel.style.minHeight = '';
    else if (current !== moment) panel.style.minHeight = panel.getBoundingClientRect().height + 'px';
    if (Number.isInteger(height) && height >= 300 && height <= 1800) {
        frame.style.height = height + 3 + 'px';
        frame.contentDocument.documentElement.classList.add('fitted');
    }
    started = typeof frame.contentWindow.selectCheckIn === 'function';
    if (!started) return;
    if (pending !== null && pending !== moment) {
        frame.contentWindow.selectCheckIn(pending);
        return;
    }
    pending = null;
    if (current !== moment) show(moment);
});

let previousWidth = innerWidth;
window.addEventListener('resize', () => {
    if (innerWidth !== previousWidth) frame.parentElement.style.minHeight = '';
    previousWidth = innerWidth;
});
if (incoming > 0) select(incoming);
tabs.forEach((tab, i) => tab.addEventListener('click', () => select(i)));
next.addEventListener('click', () => select(current + 1));
document.querySelector('#previous').addEventListener('click', () => select(current - 1));
story.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || !e.target.closest('.controls')) return;
    if (!['Home', 'End', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    select({ Home: 0, End: tabs.length - 1, ArrowLeft: current - 1, ArrowRight: current + 1 }[e.key]);
    if (tabs.includes(e.target)) tabs[current].focus({ preventScroll: true });
});
let down;
story.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || !e.isPrimary || e.target.closest('a, button')) return;
    down = { x: e.clientX, y: e.clientY, id: e.pointerId };
});
story.addEventListener('pointercancel', () => {
    down = null;
});
story.addEventListener('pointerup', e => {
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x;
    const dy = e.clientY - down.y;
    down = null;
    if (Math.abs(dx) > Math.max(48, 1.6 * Math.abs(dy))) select(current + (dx < 0 ? 1 : -1));
});
for (const link of document.querySelectorAll('a[href="#story"]')) {
    link.addEventListener('click', () => select(0));
}
// Browser iframe lazy loading can still fetch the entire runtime on the first
// screen. Load it on approach or direct navigation to the interactive example.
let observer;
function loadSample() {
    if (frame.hasAttribute('src')) return;
    frame.src = frame.dataset.src;
    observer?.disconnect();
}
for (const link of document.querySelectorAll('a[href="#try"]')) {
    link.addEventListener('click', loadSample);
}
frame.addEventListener('focus', loadSample);

const dialog = document.querySelector('#film');
const player = dialog.querySelector('video');
const description = dialog.querySelector('#movie-description');
const download = dialog.querySelector('#download');
const copyLink = document.querySelector('#copy-link');
const urlBox = document.querySelector('#film-url');
let copied;
function resetLink() {
    clearTimeout(copied);
    copyLink.textContent = copyLink.dataset.label;
    urlBox.hidden = true;
}
copyLink.addEventListener('click', async () => {
    const hash = location.hash;
    const url = new URL(location.pathname, location.origin);
    url.hash = hash;
    try {
        await navigator.clipboard.writeText(url.href);
        if (!dialog.open || location.hash !== hash) return;
        resetLink();
        copyLink.textContent = copyLink.dataset.done;
        copied = setTimeout(resetLink, 2200);
    } catch {
        if (!dialog.open || location.hash !== hash) return;
        urlBox.value = url.href;
        urlBox.hidden = false;
        urlBox.focus();
        urlBox.select();
    }
});
const editions = [...dialog.querySelectorAll('[data-film]')];
const movieHash = () => ['#film', '#reel'].includes(location.hash);
const sound = dialog.querySelector('.sound-switch');
function soundState() {
    sound.hidden = location.hash !== '#reel';
    sound.textContent = player.muted ? sound.dataset.on : sound.dataset.off;
}
sound.addEventListener('click', () => {
    player.muted = !player.muted;
    if (player.paused) player.play().catch(() => {});
    soundState();
});
player.addEventListener('volumechange', soundState);
function openMovie(gesture = false) {
    const launch = location.hash === '#reel';
    const tall = matchMedia('(max-aspect-ratio: 4/5)').matches;
    const shape = tall ? (launch ? '9x16' : '4x5') : '16x9';
    const name = launch ? (tall ? 'film-tall' : 'film-wide') : (tall ? 'portrait' : 'replay');
    const { root, code } = player.dataset;
    if (dialog.dataset.movie !== name) {
        player.pause();
        resetLink();
        dialog.dataset.shape = shape;
        dialog.dataset.movie = name;
        player.poster = root + (launch ? name : (tall ? 'portrait' : 'poster')) + '-' + code + (launch ? '.jpg?ep06' : '.png?ep06');
        player.src = root + name + '-' + code + '.mp4?ep06';
        download.href = player.src;
        download.download = 'ReAlma-' + (launch ? 'Film-' : 'Demo-') + code + '-' + shape + '.mp4';
        description.textContent = launch ? description.dataset.short : description.dataset.long;
        for (const button of editions) button.setAttribute('aria-pressed', String('#' + button.dataset.film === location.hash));
    }
    // Shared links enter quietly. Only a deliberate play gesture starts
    // the score. The real-time screen capture is always silent.
    if (!dialog.open) dialog.showModal();
    player.muted = !gesture || !launch;
    soundState();
    player.play().catch(() => {
        if (player.muted || !dialog.open) return;
        player.muted = true;
        player.play().catch(() => {});
    });
}
function followHash() {
    if (movieHash()) openMovie();
    else if (dialog.open) dialog.close();
    if (location.hash === '#try') loadSample();
    if (location.hash === '#method') document.getElementById('method').open = true;
}
for (const link of [...document.querySelectorAll('.watch[href^="#"]'), ...editions]) {
    link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        history.replaceState(null, '', link.hash || '#' + link.dataset.film);
        openMovie(true);
    });
}
document.querySelector('#close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', e => {
    if (e.target === dialog) dialog.close();
});
dialog.addEventListener('close', () => {
    // A queued close event must not stop a new playback session.
    if (dialog.open) return;
    resetLink();
    player.pause();
    player.currentTime = 0;
    if (movieHash()) history.replaceState(null, '', location.pathname + location.search);
});
window.addEventListener('hashchange', followHash);
if (document.documentElement.lang === 'en' && new URLSearchParams(location.search).get('lang') === 'zh') {
    location.replace('./zh/' + location.hash);
} else {
    followHash();
}

if (mode === 'focus' || !('IntersectionObserver' in window)) {
    loadSample();
} else if (!frame.hasAttribute('src')) {
    observer = new IntersectionObserver(entries => {
        if (entries.some(item => item.isIntersecting)) loadSample();
    }, { rootMargin: '48px 0px' });
    observer.observe(frame);
}

// The film and the seaside train have independent playback. The latter
// never downloads video for a static visit above the fold.
const train = document.querySelector('#rail');
const motion = document.querySelector('#motion');
const preference = matchMedia('(prefers-reduced-motion: reduce)');
let inView = false;
let wanted = !preference.matches && !navigator.connection?.saveData;
function reflectPlayback() {
    const playing = !train.paused;
    motion.setAttribute('aria-label', playing ? motion.dataset.off : motion.dataset.on);
    motion.classList.toggle('playing', playing);
}
function updateMotion() {
    if (!wanted || !inView || document.hidden || dialog.open) {
        train.pause();
        return;
    }
    if (!train.src) train.src = train.dataset.src;
    train.play().catch(reflectPlayback);
}
motion.addEventListener('click', () => {
    wanted = train.paused;
    inView = true;
    updateMotion();
});
train.addEventListener('playing', () => {
    train.classList.add('ready');
    reflectPlayback();
});
train.addEventListener('pause', reflectPlayback);
train.addEventListener('error', () => {
    train.classList.remove('ready');
    motion.hidden = true;
});
preference.addEventListener('change', () => {
    wanted = !preference.matches && !navigator.connection?.saveData;
    updateMotion();
});
if ('IntersectionObserver' in window && train.canPlayType('video/mp4')) {
    motion.hidden = false;
    new IntersectionObserver(entries => {
        inView = entries[0].isIntersecting;
        updateMotion();
    }, {threshold:0.1}).observe(train);
    document.addEventListener('visibilitychange', updateMotion);
    new MutationObserver(updateMotion).observe(dialog, {attributes:true,attributeFilter:['open']});
}
