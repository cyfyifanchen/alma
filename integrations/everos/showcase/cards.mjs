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
        const panels = intro.panels.map(([title, words], i) => [times[i], title, words.replace('{before}', oldCount).replace('{after}', newCount)]);
        for (const [format, width, height, scale, variant] of [
            ['social', 640, 320, 2, 'cover'],
            ['cover', 540, 675, 2, 'cover portrait'],
            ['compare', 540, 675, 2, 'strip'],
            ['hero', 900, 420, 2, 'cover'],
        ]) {
            const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
            await page.route('**/card.html', route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: read('./card.html') }));
            await page.goto(new URL('card.html', base).href);
            const geometry = await page.evaluate(
                async ({ variant, lang, intro, panels }) => {
                    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
                    const make = id => document.getElementById(id).content.cloneNode(true);
                    const main = document.querySelector('main');
                    main.className = variant;
                    if (variant === 'strip') {
                        for (const [i, [stamp, title, body]] of panels.entries()) {
                            const block = make('panel');
                            if (i === 0) block.querySelector('header').prepend(make('identity'));
                            block.querySelector('time').textContent = stamp;
                            block.querySelector('h2').textContent = title;
                            block.querySelector('.detail').textContent = body;
                            block.querySelector('img.art').src = 'art/' + ['morning', 'noon', 'dusk'][i] + '.webp';
                            if (i === 2) {
                                const line = document.createElement('p');
                                line.className = 'note';
                                line.textContent = intro.note;
                                block.querySelector('section').append(line);
                            }
                            main.append(block);
                        }
                    } else {
                        main.append(make('identity'), make('cover'));
                        main.querySelector('h1').textContent = intro.title;
                        main.querySelector('.copy').textContent = intro.copy;
                        main.querySelector('.art').src = variant.includes('portrait') ? 'art/portrait.webp' : 'art/morning.webp';
                    }
                    await Promise.all(Array.from(document.images, img => img.decode()));
                    await document.fonts.ready;
                    const bounds = [...document.querySelectorAll('h1,h2,.detail,.note,.copy')].map(el => {
                        const b = el.getBoundingClientRect();
                        const box = (el.closest('section') || main).getBoundingClientRect();
                        return { right: b.right / box.width, top: b.top - box.top, gap: box.bottom - b.bottom };
                    });
                    return bounds;
                },
                { variant, lang, intro, panels }
            );
            for (const rect of geometry) {
                assert(
                    rect.top >= 0 && rect.gap > 0 && rect.right <= (variant.includes('portrait') ? 0.98 : 0.61),
                    format + ' ' + lang + ' captions overlap the artwork: ' + JSON.stringify(rect)
                );
            }
            await page.screenshot({ path: path.join(output, format + '-' + lang + '.jpg'), type: 'jpeg', quality: 96 });
            await page.close();
        }
    }
} finally {
    await browser.close();
}
