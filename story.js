// The story can be read without loading the embedded Go sample. Once it
// starts, a change in either view selects the same public recording in both.
const story = document.querySelector('#story');
const frame = document.querySelector('#sample');
const tabs = [...document.querySelectorAll('.timeline button')];
const scenes = [...document.querySelectorAll('.still')];
const chapters = [...document.querySelectorAll('.chapter')];
const next = document.querySelector('#next');
const language = document.querySelector('.language');
const languageURL = new URL(language.href);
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
const times = tabs.map(tab => tab.textContent.trim().replace(':', ''));
const incoming = times.indexOf(new URL(location.href).searchParams.get('at'));

function show(index) {
    current = index;
    story.dataset.moment = String(index);
    chapters.forEach((chapter, i) => {
        chapter.hidden = index !== i;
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
    // In the centered presentation layout a shorter answer would move
    // the entire timeline under the pointer. Keep the current space for
    // direct clicks. Changing a scene above the sample resets the layout.
    if (mode === 'focus') {
        const figure = frame.parentElement;
        if (pending !== null) figure.style.minHeight = '';
        else if (current !== moment) figure.style.minHeight = figure.getBoundingClientRect().height + 'px';
    }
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

if (mode === 'focus') {
    window.addEventListener('resize', () => {
        frame.parentElement.style.minHeight = '';
    });
}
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
document.querySelector('a[href="#story"]').addEventListener('click', () => select(0));

const dialog = document.querySelector('#film');
const player = dialog.querySelector('video');
const description = dialog.querySelector('#movie-description');
const download = dialog.querySelector('#download');
const editions = [...dialog.querySelectorAll('[data-film]')];
const movieHash = () => ['#film', '#reel'].includes(location.hash);
function openMovie() {
    const short = location.hash === '#reel';
    const tall = matchMedia('(max-aspect-ratio: 4/5)').matches;
    const shape = short ? '9x16' : tall ? '4x5' : '16x9';
    const name = short ? 'short' : tall ? 'portrait' : 'replay';
    const { root, code } = player.dataset;
    if (dialog.dataset.shape !== shape) {
        player.pause();
        dialog.dataset.shape = shape;
        // A visit from a shared link has no prior click. The files are silent.
        // Supply a real first frame even when autoplay is disabled by the OS.
        player.muted = true;
        player.poster = short ? root + '../art/reel-' + code + '.jpg' : root + (tall ? 'portrait-' : 'poster-') + code + '.png?ep03';
        player.src = root + name + '-' + code + '.mp4?ep03';
        download.href = player.src;
        download.download = 'Alma-EverOS-EP03-' + code + '-' + shape + '.mp4';
        description.textContent = short ? description.dataset.short : description.dataset.long;
        for (const button of editions) button.setAttribute('aria-pressed', String('#' + button.dataset.film === location.hash));
    }
    if (!dialog.open) dialog.showModal();
    player.play().catch(() => {
        /* A fresh visit may require the native Play control. */
    });
}
function followHash() {
    if (movieHash()) openMovie();
    else if (dialog.open) dialog.close();
    if (location.hash === '#method') document.querySelector('details').open = true;
}
for (const link of [...document.querySelectorAll('.watch'), ...editions]) {
    link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        history.replaceState(null, '', link.hash || '#' + link.dataset.film);
        openMovie();
    });
}
document.querySelector('#close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', e => {
    if (e.target === dialog) dialog.close();
});
dialog.addEventListener('close', () => {
    player.pause();
    if (movieHash()) history.replaceState(null, '', location.pathname + location.search);
});
window.addEventListener('hashchange', followHash);
if (document.documentElement.lang === 'en' && new URLSearchParams(location.search).get('lang') === 'zh') {
    location.replace('./zh/' + location.hash);
} else {
    followHash();
}
