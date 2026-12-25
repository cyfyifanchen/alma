// Use the actual WebAssembly component in the cover, at a fixed 2:1 ratio.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const base = new URL(process.argv[2]);
const output = process.argv[3];
assert(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname));
fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ headless: true, channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
try {
    for (const lang of ['en', 'zh']) {
        const page = await browser.newPage({ viewport: { width: 1280, height: 640 } });
        // This print layout is only used by the recorder, never served in production.
        await page.route('**/card.html*', route =>
            route.fulfill({
                contentType: 'text/html; charset=utf-8',
                body: fs.readFileSync(new URL('./card.html', import.meta.url), 'utf8'),
            })
        );
        await page.goto(new URL('card.html?lang=' + lang, base).href);
        await page.waitForSelector('html[data-ready="true"]');
        await page.waitForTimeout(500);
        assert.equal(await page.evaluate(() => document.body.scrollHeight), 640);
        await page.screenshot({ path: path.join(output, 'social-' + lang + '.png') });
        await page.close();
    }
} finally {
    await browser.close();
}
