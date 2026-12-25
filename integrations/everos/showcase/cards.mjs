// Print artwork and measured comparison in both languages. Run against
// a loopback build. The numeric captions come from the scheduler records.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const base = new URL(process.argv[2]);
const output = process.argv[3];
assert(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname));
fs.mkdirSync(output, { recursive: true });
const read = file => fs.readFileSync(new URL(file, import.meta.url), 'utf8');
const json = file => JSON.parse(read(file));
const captions = json('./print.json');
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
try {
    for (const lang of ['en', 'zh']) {
        const folder = '../../../desktop-native/internal/checkins/samples/' + (lang === 'zh' ? 'zh-' : '');
        const before = json(folder + 'baseline-dispatch.json');
        const after = json(folder + 'full-dispatch.json');
        const intro = captions[lang];
        assert.deepEqual(
            before.map(r => r.at),
            after.map(r => r.at)
        );
        assert.deepEqual(
            after.map(r => r.preview.reason),
            ['ready', 'cancelled', 'cancelled']
        );
        const times = after.map(r => new Date(r.at).toLocaleTimeString('en-GB', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit' }));
        assert.deepEqual(times, ['09:30', '13:30', '17:30']);
        const oldCount = before.reduce((n, r) => n + r.default.requests, 0);
        const newCount = after.reduce((n, r) => n + r.plansOnly.requests, 0);

        assert.equal(oldCount, 3);
        assert.equal(newCount, 1);
        for (const [format, width, height, variant] of [
            ['social', 640, 320, 'wide'],
            ['cover', 540, 675, 'portrait feed'],
            ['compare', 540, 675, 'strip'],
            ['hero', 900, 432, 'wide'],
            ['wall', 540, 960, 'portrait'],
        ]) {
            const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
            await page.goto(base.href);
            await page.setContent(read('./card.html'));
            await page.evaluate(async ({lang, intro, times, variant, oldCount, newCount}) => {
                document.documentElement.lang = lang;
                document.body.className = variant;
                const art = ['afterimage', 'revision', 'silence'];
                document.querySelector('.art').src = 'art/' + (variant === 'portrait' ? 'portrait' : art[0]) + '.webp';
                document.querySelector('.tag').textContent = intro.tag;
                document.querySelector('.foot').textContent = intro.edition;
                const node = (tag, parent, text, style) => {
                    const el = document.createElement(tag);
                    if (text) el.textContent = text;
                    if (style) el.className = style;
                    parent.append(el);
                    return el;
                };
                if (variant === 'strip') {
                    const wrap = document.querySelector('.series');
                    for (const [i, [title, line]] of intro.panels.entries()) {
                        const block = node('div', wrap, '', 'shot');
                        node('img', block, '', 'art').src = 'art/' + art[i] + '.webp';
                        const content = node('section', block);
                        const header = node('header', content);
                        if (i === 0) node('img', header).src = 'wordmark.svg';
                        node('time', header, times[i]);
                        node('h2', content, title);
                        node('p', content, line);
                        if (i === 2) node('span', content, (lang === 'zh' ? '只跟进待办 · 模拟请求' : 'Plans only · Requests') + '　' + oldCount + ' → ' + newCount);
                    }
                }
                await Promise.all([...document.images].map(img => img.decode()));
                await document.fonts.ready;
                const tested = variant === 'strip' ? '.shot section' : '.copy,.lockup';
                for (const el of document.querySelectorAll(tested)) {
                    const b = el.getBoundingClientRect();
                    const h = el.offsetParent.getBoundingClientRect();
                    if (b.top < h.top || b.bottom > h.bottom || el.scrollWidth + b.left > innerWidth * (variant.startsWith('portrait') ? .99 : .44))
                        throw Error('Outside print area ' + lang + ' ' + variant + ' ' + el.textContent);
                }
            }, {lang, intro, times, variant, oldCount, newCount});
            await page.screenshot({path: path.join(output, format + '-' + lang + '.jpg'), type: 'jpeg', quality: 95});
            await page.close();
        }
    }
} finally {
    await browser.close();
}
