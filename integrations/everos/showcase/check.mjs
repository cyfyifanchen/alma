// Exercise the built site with the real Go sample. Use a local HTTP server.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = new URL(process.argv[2] || 'http://127.0.0.1:8000/');
assert(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Use a loopback build');
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });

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
                const root = document.getElementById('sample').contentDocument.documentElement;
                return root.classList.contains('fitted') && root.dataset.moment === String(i) && document.getElementById('story').dataset.moment === String(i);
            },
            index,
            { timeout: 45000 }
        );
    try {
        await page.goto(url.href, { waitUntil: 'domcontentloaded' });
        // Opening a link in a fresh tab must work before the first click.
        await page.waitForFunction(
            duration => {
                const video = document.querySelector('video');
                return document.querySelector('dialog').open && video.muted && video.duration === duration && video.currentTime > 0;
            },
            touch ? 15 : 30
        );
        assert.ok(await page.locator('video').evaluate(v => Boolean(v.poster)));
        await page.locator('#close').click();
        await page.waitForFunction(() => !location.hash);
        await page.evaluate(async () => {
            document.getElementById('sample').loading = 'eager';
            await document.fonts.ready;
        });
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
        await page.locator('#story .watch').click();
        for (const [name, seconds, w, h] of [
            ['film', 30, touch ? 1080 : 1920, touch ? 1350 : 1080],
            ['reel', 15, 1080, 1920],
        ]) {
            if (name === 'reel') await page.locator('[data-film="reel"]').click();
            await page.waitForFunction(n => {
                const v = document.querySelector('video');
                return v.duration === n && v.currentTime > 0.1;
            }, seconds);
            assert.deepEqual(await page.locator('video').evaluate(v => [v.videoWidth, v.videoHeight]), [w, h]);
        }
        await page.locator('#close').click();
        await page.waitForFunction(() => !document.querySelector('dialog').open && document.querySelector('video').paused);
        assert.deepEqual(errors, []);
        console.log('OK', language, width, height, focus ? 'focus' : 'normal');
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
