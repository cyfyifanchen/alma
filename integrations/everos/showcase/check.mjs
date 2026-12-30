// Exercise the built site with the real Go sample. Use a local HTTP server.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const base = new URL(process.argv[2] || 'http://127.0.0.1:8000/');
assert(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Use a loopback build');
const safari = process.argv[3] === 'webkit';
const browser = safari ? await webkit.launch() : await chromium.launch({
    channel: 'chrome', args: ['--enable-unsafe-swiftshader'],
});

async function check(language, width, height, focus) {
    const touch = width < 700;
    const page = await browser.newPage({
        viewport: { width, height },
        hasTouch: touch,
        isMobile: touch,
        reducedMotion: 'reduce',
    });
    const url = new URL(language === 'zh' ? 'zh/' : './', base);
    if (focus) url.searchParams.set('view', 'focus');
    url.searchParams.set('at', '1730');
    url.hash = touch ? 'reel' : 'film';
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => {
        if (r.status() >= 400 && r.url().startsWith(base.href)) errors.push([r.status(), r.url()]);
    });
    const sync = index =>
        page.waitForFunction(
            i => {
                const root = document.getElementById('sample').contentDocument?.documentElement;
                return root?.classList.contains('fitted') && root.dataset.moment === String(i) && document.getElementById('story').dataset.moment === String(i);
            },
            index,
            { timeout: 45000 }
        );
    try {
        await page.addInitScript(() => {
            // Test the copy action without changing the system clipboard.
            Object.defineProperty(navigator, 'clipboard', {
                value: { writeText: async value => { window.savedURL = value; } },
            });
        });
        await page.goto(url.href, { waitUntil: 'domcontentloaded' });
        // Opening a link in a fresh tab must work before the first click.
        await page.waitForFunction(
            duration => {
                const video = document.querySelector('#film video');
                return document.querySelector('dialog').open && video.muted && video.duration === duration && video.currentTime > 0;
            },
            touch ? 24 : 30
        );
        assert.ok(await page.locator('#film video').evaluate(v => Boolean(v.poster)));
        if (!focus) assert(!await page.locator('#sample').getAttribute('src'));
        if (touch) {
            await page.locator('.sound-switch').click();
            await page.waitForFunction(() => !document.querySelector('#film video').muted);
        }
        await page.locator('#close').click();
        await page.waitForFunction(() => !location.hash);
        await page.evaluate(async () => {
            await document.fonts.ready;
        });
        await page.locator('#try').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
        await sync(2);
        const tabs = page.locator('.timeline button');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        assert.equal((await page.locator('html').getAttribute('lang')).slice(0, 2), language);
        assert.deepEqual(await page.locator('#method tbody tr td:last-child').allTextContents(), ['3', '3', '1']);
        await tabs.last().press('Home');
        await sync(0);
        const frame = page.locator('#sample');
        await frame.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await page.waitForTimeout(160);
        const box = await frame.boundingBox();
        const click = r => {
            const x = box.x + box.width * r,
                y = box.y + 45;
            return touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
        };
        await click(0.5);
        await sync(1);
        await page.waitForFunction(() => location.search.includes('at=1330'));
        const after = await frame.boundingBox();
        assert(Math.abs(box.y - after.y) < 12, 'The native timeline moved between presses');
        await click(0.81);
        await sync(2);
        assert.equal(new URL(await page.locator('.language').getAttribute('href')).searchParams.get('at'), '1730');
        await page.locator('#method summary').click();
        assert(await page.locator('#method').evaluate(d => d.open));
        const train = page.locator('#rail');
        assert(!await train.getAttribute('src'), 'Reduced motion should leave the train still');
        await page.locator('#motion').click();
        await page.waitForFunction(() => document.querySelector('#rail').currentTime > 0.1);
        await page.locator('#motion').click();
        assert(await train.evaluate(v => v.paused));
        await page.locator('#try .watch').click();
        for (const [name, seconds, w, h] of [
            ['film', 30, touch ? 1080 : 1920, touch ? 1350 : 1080],
            ['reel', 24, touch ? 1080 : 1920, touch ? 1920 : 1080],
        ]) {
            if (name === 'reel') await page.locator('[data-film="reel"]').click();
            await page.waitForFunction(n => {
                const v = document.querySelector('#film video');
                return v.duration === n && v.currentTime > 0.1;
            }, seconds);
            await page.locator('#copy-link').click();
            assert.equal(await page.evaluate(() => window.savedURL),
                new URL(url.pathname + '#' + name, base).href);
            assert.equal(await page.locator('.sound-switch').isVisible(), name === 'reel');
            assert.equal(await page.locator('#film video').evaluate(v => v.muted), name === 'film');
            const shape = touch ? (name === 'reel' ? '9x16' : '4x5') : '16x9';
            const stem = name === 'reel' ? 'Film' : 'Demo';
            assert.equal(await page.locator('#download').getAttribute('download'),
                'ReAlma-' + stem + '-' + language + '-' + shape + '.mp4');
            assert.deepEqual(await page.locator('#film video').evaluate(v => [v.videoWidth, v.videoHeight]), [w, h]);
        }
        await page.locator('#close').click();
        await page.waitForFunction(() => !document.querySelector('dialog').open && document.querySelector('#film video').paused);
        const premiere = await page.locator('#story .watch').getAttribute('href');
        assert.equal(new URL(premiere, page.url()).href, new URL(language === 'zh' ? 'film/' : 'film/en.html', base).href);
        await page.locator('.end .watch[href="#reel"]').click();
        await page.waitForFunction(() => document.querySelector('#film video').currentTime > 0.1 && location.hash === '#reel');
        await page.locator('#close').click();
        assert.deepEqual(errors, []);
        console.log('OK', safari ? 'webkit' : 'chromium', language, width, height, focus ? 'focus' : 'normal');
    } finally {
        await page.goto('about:blank', { waitUntil: 'commit' }).catch(() => {});
        await page.close();
    }
}
try {
    await check('zh', 393, 852, false);
    await check('en', 1280, 720, true);
} finally {
    await browser.close();
}
