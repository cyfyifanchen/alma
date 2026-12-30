'use strict';
// JSDOM uses the installed development dependency. It never fetches the embed or MP4.
const test = require('node:test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { strict: assert } = require('node:assert');
const { JSDOM } = require('jsdom');
const read = file => readFileSync(join(__dirname, file), 'utf8');

function screening(t, page = 'index.html', query = '') {
    const dom = new JSDOM(read(page), { url: 'https://example.test/' + query, pretendToBeVisual: true, runScripts: 'outside-only' });
    const { window } = dom;
    t.after(() => window.close());
    const get = id => window.document.getElementById(id);
    const movie = get('movie');
    let plays = 0;
    let paused = true;
    const timers = new Map();
    let now = 0;
    let nextId = 0;
    Object.defineProperty(window.performance, 'now', { value: () => now });
    window.setTimeout = (fn, delay = 0) => {
        timers.set(++nextId, { fn, at: now + delay });
        return nextId;
    };
    window.clearTimeout = id => timers.delete(id);
    function tick(ms) {
        const end = now + ms;
        while (timers.size) {
            const [id, timer] = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
            if (timer.at > end) break;
            now = timer.at;
            timers.delete(id);
            timer.fn();
        }
        now = end;
    }
    window.matchMedia = () => ({ matches: false });
    const tracks = [];
    tracks.addEventListener = () => {};
    Object.defineProperties(movie, {
        textTracks: { value: tracks },
        paused: { get: () => paused },
        readyState: { value: 1 },
    });
    movie.load = () => {
        movie.currentTime = 0;
    };
    movie.pause = () => {
        paused = true;
    };
    movie.play = async () => {
        plays++;
        paused = false;
        movie.dispatchEvent(new window.Event('playing'));
    };
    window.eval(read('film.js'));
    const loseFocus = () => window.dispatchEvent(new window.Event('blur'));
    // A single click on a frame can deliver two notifications. It must
    // change the transport just once and then allow a second gesture.
    function press() {
        get('suno').focus();
        loseFocus();
        tick(170);
    }
    return { movie, get, tick, press, window, plays: () => plays, loseFocus, state: () => get('screen').dataset.state };
}

for (const locale of ['index.html', 'en.html']) {
    test(locale + ' one gesture starts, pauses, resumes and replays the film', t => {
        const { movie, get, tick, plays, press, state, loseFocus } = screening(t, locale);
        const original = get('suno');
        assert.equal(state(), 'ready');
        assert.ok(movie.paused && movie.muted && !movie.controls);
        loseFocus();
        tick(200);
        assert.equal(plays(), 0);
        press();
        assert.equal(plays(), 1);
        assert.equal(state(), 'playing');
        assert.equal(movie.currentTime, 0);
        tick(7850);
        movie.currentTime = 8;
        press();
        assert.equal(state(), 'paused');
        assert.ok(movie.paused);
        tick(30000);
        assert.equal(get('suno'), original);
        assert.equal(movie.currentTime, 8);
        assert.equal(plays(), 1);
        press();
        assert.equal(plays(), 2);
        assert.equal(state(), 'playing');
        assert.equal(movie.currentTime, 8);
        tick(16000);
        assert.equal(get('suno'), original);
        movie.currentTime = 24;
        tick(1000);
        assert.equal(state(), 'finished');
        assert.equal(get('clock').textContent, '00:24');
        assert.ok(movie.paused && movie.muted);
        assert.equal(original.isConnected, false);
        assert.equal(get('suno').src, original.src);
        press();
        assert.equal(plays(), 3);
        assert.equal(movie.currentTime, 0);
    });
}

test('keyboard traversal and unfocused windows do not start playback', t => {
    const { get, plays, tick, loseFocus, window } = screening(t);
    window.document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab' }));
    get('suno').focus();
    loseFocus();
    tick(500);
    assert.equal(window.document.activeElement, get('suno'));
    get('rewind').focus();
    loseFocus();
    tick(500);
    assert.equal(plays(), 0);
});

test('reset cancels a pending cue and stops both timelines during playback', t => {
    const { movie, get, tick, plays, press, state } = screening(t);
    get('suno').focus();
    get('rewind').click();
    tick(26000);
    assert.equal(plays(), 0);
    press();
    const active = get('suno');
    movie.currentTime = 10;
    get('rewind').click();
    assert.equal(active.isConnected, false);
    assert.ok(movie.paused && movie.muted);
    assert.equal(movie.currentTime, 0);
    tick(26000);
    assert.equal(state(), 'ready');
    assert.equal(plays(), 1);
});

test('a chapter stops the music and the next play starts both from zero', t => {
    const { movie, window, get, press, tick, state } = screening(t);
    press();
    const original = get('suno');
    window.document.querySelector('[data-at="12.4"]').click();
    tick(26000);
    assert.equal(original.isConnected, false);
    assert.ok(movie.paused);
    assert.equal(movie.currentTime, 12.4);
    assert.equal(state(), 'preview');
    assert.equal(get('clock').textContent, '00:12');
    press();
    assert.equal(movie.currentTime, 0);
    assert.equal(state(), 'playing');
});

test('a shared timestamp stays paused and changing format preserves playback and pause', t => {
    const { movie, get, press, plays } = screening(t, 'en.html', '?t=14&view=4x5');
    assert.equal(movie.currentTime, 14);
    assert.ok(movie.paused);
    assert.match(movie.src, /ReAlma-X-4x5\.mp4$/);
    get('wide').click();
    assert.equal(movie.currentTime, 14);
    assert.equal(plays(), 0);
    press();
    assert.equal(movie.currentTime, 0);
    movie.currentTime = 6;
    get('tall').click();
    assert.equal(movie.currentTime, 6);
    assert.ok(movie.muted);
    assert.equal(movie.paused, false);
    press();
    get('wide').click();
    assert.ok(movie.paused);
    assert.equal(movie.currentTime, 6);
});

test('a film error also stops the song and leaves the download available', t => {
    const { movie, window, get, press, tick, state } = screening(t);
    const original = get('suno');
    press();
    movie.dispatchEvent(new window.Event('error'));
    tick(26000);
    assert.ok(movie.paused);
    assert.equal(original.isConnected, false);
    assert.equal(state(), 'ready');
    assert.match(get('feedback').textContent, /MP4/);
});

test('a blocked start cannot leave the soundtrack running by itself', async t => {
    const { movie, get, press, state } = screening(t, 'en.html');
    const original = get('suno');
    movie.play = async () => {
        throw new Error('blocked');
    };
    press();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(original.isConnected, false);
    assert.ok(movie.paused);
    assert.equal(state(), 'ready');
    assert.match(get('feedback').textContent, /MP4/);
});
