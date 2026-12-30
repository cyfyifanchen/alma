'use strict';
// The public replay can bundle its data for offline use, but it must always
// agree with the raw, reproducible study. Never execute the bundle as code.
const assert = require('node:assert/strict');
const test = require('node:test');
const { readFileSync, readdirSync } = require('node:fs');
const path = require('node:path');

const read = name => readFileSync(path.join(__dirname, name), 'utf8');

test('the published arithmetic is the same as the CLI verifier', () => {
    const source = read('weekly-review/check.cjs');
    const cli = source.indexOf('if(typeof module');
    assert.ok(cli > 0);
    assert.equal(read('../tide/check.js').trim(), source.slice(0, cli).trim());
});

test('both browser examples contain the original ledgers, prompts and results', () => {
    const data = read('../tide/fixtures.js').trim();
    const prefix = 'const kits=';
    assert.ok(data.startsWith(prefix) && data.endsWith(';'));
    const bundled = JSON.parse(data.slice(prefix.length, -1));
    const expected = ['', 'second/'].map(dir => {
        const results = readdirSync(path.join(__dirname, dir, 'results')).filter(name => name.endsWith('.json'));
        const kit = {
            csv: read(dir + 'orders.csv'),
            scene: JSON.parse(read(dir + 'case.json')),
        };
        for (const file of results) {
            kit[file.slice(0, -5)] = JSON.parse(read(dir + 'results/' + file));
        }
        return kit;
    });
    assert.deepEqual(bundled, expected);
});

test('the page loads the offline verifier and recordings before the replay', () => {
    const html = read('../index.html');
    const scripts = Array.from(html.matchAll(/<script\s+src="([^"]+)"/g), m => m[1].split('?')[0]);
    assert.deepEqual(scripts.slice(0, 3), ['tide/check.js', 'tide/fixtures.js', 'tide/replay.js']);
    for (const asset of scripts.concat(['tide/story.css', 'tide/harbor.jpg', 'tide/harbor-tall.jpg'])) {
        assert.ok(scripts.includes(asset) || html.includes('"' + asset + '"'));
        assert.ok(readFileSync(path.join(__dirname, '..', asset)).length);
    }
});

test('both weekly premiere links open the scored film and no longer load the old standalone song', () => {
    const html = read('../index.html');
    for (const id of ['music', 'see-film']) {
        const link = html.match(new RegExp('<a [^>]*id="' + id + '"[^>]*>'))?.[0];
        assert.ok(link?.includes('href="../film/"'), id);
    }
    assert.doesNotMatch(html + read('../tide/scene.js') + read('../tide/screening.js'), /<audio|clouds\.mp3|getElementById\('score'\)/i);
    assert.match(read('../tide/screening.js'), /location\.hash === '#film'/);
});
