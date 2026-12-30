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
    let nextId = 0;
    window.setTimeout = (fn, delay) => {
        timers.set(++nextId, { fn, delay });
        return nextId;
    };
    window.clearTimeout = id => timers.delete(id);
    function tick(max) {
        for (const [id, timer] of [...timers]) if (timer.delay <= max && timers.delete(id)) timer.fn();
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
    return { movie, get, tick, plays: () => plays, loseFocus: () => window.dispatchEvent(new window.Event('blur')) };
}
for (const locale of ['index.html', 'en.html']) {
    test(locale + ' waits for the official player, starts once, then prevents repeat', t => {
        const { movie, get, tick, plays, loseFocus } = screening(t, locale);
        const original = get('suno');
        loseFocus();
        tick(200);
        assert.equal(plays(), 0);
        original.focus();
        loseFocus();
        tick(200);
        assert.equal(plays(), 1);
        assert.ok(movie.muted);
        assert.equal(movie.currentTime, 0);
        movie.currentTime = 14;
        loseFocus();
        tick(200);
        assert.equal(plays(), 1);
        assert.equal(movie.currentTime, 14);
        tick(25000);
        assert.notEqual(get('suno'), original);
        assert.equal(original.isConnected, false);
        assert.equal(get('suno').src, original.src);
        assert.equal(movie.currentTime, 14);
        get('suno').focus();
        tick(200);
        assert.equal(plays(), 2);
        assert.equal(movie.currentTime, 0);
    });
}
test('reset cancels pending starts and restores the independent local film', t => {
    const { movie, get, tick, plays } = screening(t);
    get('suno').focus();
    get('rewind').click();
    tick(26000);
    assert.ok(movie.paused);
    assert.equal(plays(), 0);
    get('start').click();
    assert.equal(plays(), 1);
    assert.equal(movie.muted, false);
    movie.currentTime = 10;
    get('suno').focus();
    tick(200);
    assert.equal(movie.currentTime, 0);
    assert.ok(movie.muted);
    get('rewind').click();
    assert.equal(movie.paused, true);
    assert.equal(movie.currentTime, 0);
    assert.equal(movie.muted, false);
});
test('a shared timestamp stays paused and the selected cut can follow the song', t => {
    const { movie, get, tick, plays } = screening(t, 'en.html', '?t=14&view=4x5');
    assert.equal(movie.currentTime, 14);
    assert.ok(movie.paused);
    assert.match(movie.src, /ReAlma-X-4x5\.mp4$/);
    get('wide').click();
    assert.equal(movie.currentTime, 14);
    assert.equal(plays(), 0);
    get('suno').focus();
    tick(200);
    movie.currentTime = 6;
    get('tall').click();
    assert.equal(movie.currentTime, 6);
    assert.ok(movie.muted);
    assert.equal(movie.paused, false);
});
