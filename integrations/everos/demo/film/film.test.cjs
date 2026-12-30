'use strict';
// Tests use the committed files and the local checker. No network or model.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { join } = require('node:path');
const bytes = file => readFileSync(join(__dirname, file));
const read = file => bytes(file).toString('utf8');
const study = file => read('../weekly/study/' + file);

test('both players use the same local film assets and timeline', () => {
    const js = read('film.js');
    const css = read('film.css');
    for (const file of ['index.html', 'en.html']) {
        const html = read(file);
        for (const [, asset] of html.matchAll(/(?:src|srcset|poster|href)="([^"]+)"/g)) {
            if (asset.startsWith('#') || asset.startsWith('https://')) continue;
            assert.match(asset, /^[\w.-]+(?:\?summer-(?:light|cuts))?$/);
            assert.ok(bytes(asset.split('?')[0]).length > 0, asset);
        }
        assert.deepEqual(
            [...html.matchAll(/data-at="([\d.]+)"/g)].map(m => Number(m[1])),
            [0, 3.1, 6.2, 9.3, 12.4, 16.533]
        );
        assert.match(html, /export ALMA_EVEROS_INDEX=0\nintegrations\/everos\/run\.sh pnpm dev/);
        assert.equal((html.match(/<picture\b/g) || []).length, 5);
        assert.equal((html.match(/(?:data-)?srcset="[^"]+-tall\.(?:jpg|webp)"/g) || []).length, 5);
        assert.match(html, /id="song-panel"[^>]+aria-expanded="false"/);
        assert.match(html, /weekly\/#try/);
        assert.match(html, /github\.com\/yetone\/alma/);
        assert.doesNotMatch(html + css + js, /<audio|<video[^>]*autoplay|\/Users\/|data:audio|\.(?:mp3|wav|ogg|m4a|flac)|suno\.ai/i);
    }
    for (const [, asset] of css.matchAll(/url\(['"]?([\w.-]+)['"]?\)/g)) assert.ok(bytes(asset).length);
    for (const asset of [
        'ReAlma-Summer-4x3.mp4',
        'ReAlma-Summer-9x16.mp4',
        'ReAlma-Summer-16x9.mp4',
        'ReAlma-Summer-4x5.mp4',
        'harbor-tall.jpg',
        'harbor.jpg',
    ]) {
        assert.ok(js.includes(asset));
        assert.ok(bytes(asset).length);
    }
});

test('the sole external player and the credit refer to the selected Suno take', () => {
    const take = '1867da43-efb7-4d1a-a315-080f2efc70a1';
    for (const file of ['index.html', 'en.html']) {
        const html = read(file);
        const frames = html.match(/<iframe\b[^>]*>/g);
        assert.equal(frames.length, 1);
        assert.doesNotMatch(html, /<video[^>]*\bcontrols\b|id="start"|单独看画面|Film only|分别暂停|pause them separately/i);
        assert.match(html, /<video[^>]*\bmuted\b/);
        assert.ok(frames[0].includes('src="https://suno.com/embed/' + take + '"'));
        assert.match(frames[0], /title="Suno [^"]+"/);
        assert.match(frames[0], /loading="lazy"/);
        assert.match(html, /frame-src https:\/\/suno.com; media-src 'self'/);
        assert.deepEqual(
            [...html.matchAll(/src="(https?:[^"]+)"/g)].map(m => m[1]),
            ['https://suno.com/embed/' + take]
        );
        assert.ok(html.includes('href="https://suno.com/song/' + take + '"'));
        for (const id of ['rewind', 'clock', 'score-hint', 'suno']) assert.equal(html.split('id="' + id + '"').length, 2);
    }
    assert.doesNotMatch(read('film.js'), /https?:|postMessage|contentWindow|contentDocument|new Audio\(|fetch\(/);
});

test('summer masters support streaming and match the 24 second timeline', () => {
    for (const [file, w, h] of [
        ['ReAlma-Summer-4x3.mp4', 1920, 1440],
        ['ReAlma-Summer-9x16.mp4', 1080, 1920],
        ['ReAlma-Summer-4x5.mp4', 1080, 1350],
        ['ReAlma-Summer-16x9.mp4', 1920, 1080],
    ]) {
        const data = bytes(file);
        assert.ok(data.length < 32 * 1024 * 1024);
        const metadata = checkMedia(data);
        const avc = metadata.indexOf('avc1');
        assert.ok(avc > 0);
        assert.equal(metadata.readUInt16BE(avc + 28), w);
        assert.equal(metadata.readUInt16BE(avc + 30), h);
    }
});

test('summer downloads, posters, teaser and subtitles match the published checksums', () => {
    const entries = read('SUMMER-SHA256SUMS')
        .trim()
        .split('\n')
        .map(line => line.split('  '));
    const expected = new Set([
        ...['4x3', '4x5', '9x16', '16x9'].map(cut => 'ReAlma-Summer-' + cut + '.mp4'),
        ...['zh', 'en'].flatMap(lang => ['', '4x5-', '9x16-'].map(cut => 'summer-' + cut + lang + '.jpg')),
        ...['en', 'zh-CN'].flatMap(lang => ['srt', 'vtt'].map(ext => 'ReAlma.' + lang + '.' + ext)),
        'summer-teaser.webp',
    ]);
    for (const [digest, file] of entries) {
        assert.ok(expected.delete(file), file);
        assert.equal(createHash('sha256').update(bytes(file)).digest('hex'), digest, file);
    }
    assert.equal(expected.size, 0);
    for (const page of ['index.html', 'en.html']) {
        const html = read(page);
        const links = new Set([...html.matchAll(/href="([^"]+\.mp4)"/g)].map(m => m[1]));
        assert.equal(links.size, 4);
        for (const item of links) assert.match(item, /^ReAlma-Summer-/);
    }
});

test('the original releases remain fast-start H.264/AAC and match the release checksums', () => {
    const entries = read('SHA256SUMS')
        .trim()
        .split('\n')
        .map(line => line.split('  '));
    const names = new Set(entries.map(row => row[1]));
    assert.equal(entries.length, 9);
    for (const filename of [
        'ReAlma-16x9.mp4',
        'ReAlma-X-4x5.mp4',
        'poster-4x5.jpg',
        'poster-16x9.jpg',
        'teaser.webp',
        'ReAlma.en.srt',
        'ReAlma.zh-CN.srt',
        'ReAlma.en.vtt',
        'ReAlma.zh-CN.vtt',
    ])
        assert.ok(names.has(filename), filename);
    for (const [digest, file] of entries) {
        const data = bytes(file);
        assert.equal(createHash('sha256').update(data).digest('hex'), digest, file);
        if (!file.endsWith('.mp4')) continue;
        checkMedia(data);
    }
});
function checkMedia(data) {
    assert.equal(data.toString('ascii', 4, 8), 'ftyp');
    const moov = data.indexOf('moov');
    const mdat = data.indexOf('mdat');
    assert.ok(moov > 0 && mdat > moov);
    const metadata = data.subarray(moov, mdat);
    assert.ok(metadata.includes('avc1') && metadata.includes('mp4a'));
    const header = metadata.indexOf('mvhd');
    assert.ok(header > 0);
    assert.equal(metadata[header + 4], 0);
    assert.equal(metadata.readUInt32BE(header + 20) / metadata.readUInt32BE(header + 16), 24);
    return metadata;
}

test('Chinese and English subtitles are continuous, start at zero and end at 24 seconds', () => {
    const tracks = ['zh-CN', 'en'].map(lang => {
        const srt = read('ReAlma.' + lang + '.srt')
            .trim()
            .replaceAll(/(\d\d:\d\d:\d\d),(\d{3})/g, '$1.$2');
        const vtt = read('ReAlma.' + lang + '.vtt').trim();
        assert.equal(vtt, 'WEBVTT\n\n' + srt);
        const cues = [...vtt.matchAll(/^(\d\d:\d\d:\d\d\.\d{3}) --> (\d\d:\d\d:\d\d\.\d{3})$/gm)].map(m => m.slice(1));
        assert.equal(cues.length, 9);
        assert.equal(cues[0][0], '00:00:00.000');
        assert.equal(cues.at(-1)[1], '00:00:24.000');
        for (let i = 0; i < cues.length; i++) {
            assert.ok(cues[i][0] < cues[i][1]);
            if (i) assert.equal(cues[i][0], cues[i - 1][1]);
        }
        return cues;
    });
    assert.deepEqual(tracks[0], tracks[1]);
});

test('check-in excerpts match the default run and the ledger result is independent', () => {
    const { results } = JSON.parse(study('results/default.json'));
    assert.ok(results['baseline.open'].includes('待付款32笔，'));
    assert.ok(results['baseline.open'].includes('再核对下结算状态'));
    assert.ok(results['basic.open'].includes('本周实际成交是88笔——别写环比增长了'));
    const checker = require('../weekly/study/weekly-review/check.cjs');
    const preview = JSON.parse(study('previews/basic.json'));
    assert.equal(preview.scope, 'markdown');
    assert.ok(preview.sources.some(s => s.origin === 'memory' && s.text.includes('以后只算已结算的订单，待付款别算。')));
    const result = checker.check(preview, study('orders.csv'), '2026-12-24');
    assert.deepEqual([result.before, result.after, result.pending, result.delta.percentage], [100, 88, 32, -12]);
    assert.equal(result.after + result.pending, 120);
    const alt = checker.check(JSON.parse(study('previews/alternate.json')), study('orders.csv'), '2026-12-24');
    assert.equal(alt.delta.percentage, 20);
});
