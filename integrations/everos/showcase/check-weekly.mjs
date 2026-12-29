// Rehearse only the synthetic weekly demo. Clipboard writes are mocked.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const base = new URL(process.argv[2] || 'http://127.0.0.1:8000/');
assert(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Use a loopback build');
const wk = new URL('weekly/', base).href;
const engine = process.argv[3] === 'webkit' ? 'webkit' : 'chromium';

async function visit(engine, w, h) {
    const b = await { chromium, webkit }[engine].launch(engine === 'chromium' ? { channel: 'chrome' } : { headless: true });
    const mobile = w < 610;
    const page = await b.newPage({ viewport: { width: w, height: h }, locale: 'zh-CN', hasTouch: mobile, reducedMotion: 'reduce' });
    const errors = [];
    let step = '';
    try {
        page.setDefaultTimeout(70000);
        page.on('pageerror', e => errors.push(e.message));
        page.on('response', r => {
            if (r.status() >= 400) errors.push([r.url().slice(0, 110), r.status()]);
        });
        page.on('console', m => {
            if (m.type() === 'error' && !/favicon.ico/.test(m.text())) errors.push(m.text().slice(0, 160));
        });
        await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async x => (window.copyvalue = x) } }));
        const at = s => page.locator(s),
            tap = async s => (mobile ? at(s).tap() : at(s).click());
        const filmPlaying = ms =>
            page.waitForFunction(v0 => {
                const v = document.querySelector('#weekly-player');
                return v.currentTime >= v0 && !v.paused && v.readyState >= 2 && v.controls && v.duration === 24 && !v.muted;
            }, ms);
        step = 'open';
        await page.goto(wk, { waitUntil: 'domcontentloaded' });
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await at('#air-control').getAttribute('aria-pressed'), 'false');
        assert(await at('#score').evaluate(e => e.paused));
        await tap('#air-control');
        assert.equal(await at('#air-control').getAttribute('aria-pressed'), 'true');
        await tap('#air-control');
        await tap('#unveil');
        assert(await at('#leave-art').isVisible());
        await page.keyboard.press('Escape');
        assert(await at('#unveil').isVisible());
        if (mobile) {
            await tap('.menu');
            assert(await at('#nav-mobile').isVisible());
            await page.keyboard.press('Escape');
            assert(await at('#nav-mobile').isHidden());
        }
        step = 'score';
        await tap('#music');
        await page.waitForFunction(() => document.getElementById('score').currentTime > 0.05);
        await tap('#see-film');
        await filmPlaying(0.25);
        assert(await at('#score').evaluate(e => e.paused));
        await tap('#dismiss-film');
        await page.waitForFunction(() => !location.hash);
        step = 'direct link';
        await page.goto(wk + '#film');
        await at('#film[open]').waitFor();
        await at('#start-film').waitFor();
        assert(await at('#weekly-player').evaluate(v => v.paused && !v.controls));
        const icon = await at('#start-film .play-icon').boundingBox();
        assert(Math.abs(icon.width - icon.height) < 1.2, JSON.stringify(icon));

        step = 'chapter';
        if (await at('#cue-toggle').isVisible()) {
            await tap('#cue-toggle');
        }
        await tap('[data-time="8.9"]');
        await filmPlaying(8.92);
        const first = await at('#weekly-player').evaluate(v => [v.videoHeight, v.currentTime]);
        assert.equal(first[0], mobile ? 1920 : 1350);
        step = 'change playback ratio';
        await tap(mobile ? '[data-cut="4x5"]' : '[data-cut="9x16"]');
        await filmPlaying(8.92);
        const next = await at('#weekly-player').evaluate(v => [v.videoHeight, v.currentTime]);
        assert.notEqual(first[0], next[0]);
        assert(next[1] + 0.3 >= first[1], first[1] + '->' + next[1]);
        await page.waitForFunction(() => !document.querySelector('#weekly-player').seeking);
        await at('#weekly-player').evaluate(e => (e.currentTime = 22.5));
        await at('#start-film').waitFor();
        assert(await at('#weekly-player').evaluate(v => v.ended));
        await tap('#start-film');
        await filmPlaying(0.18);
        await tap('#film-lab');
        await page.waitForFunction(() => location.hash === '#try' && !document.querySelector('#film').open);
        step = 'lab';
        const check = async val => {
            assert.equal(await at('#delta').innerText(), val);
            assert.equal(await at('#copy').isDisabled(), !val);
            assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        };
        await check('−12%');
        await tap('#copy');
        assert.equal(await page.evaluate(() => window.copyvalue), '本周已结算订单88笔，上周100笔，环比下降12%。');
        await tap('button[data-state=alternate]');
        await check('+20%');
        await tap('button[data-state=forgotten]');
        await check('');
        assert((await at('#metric').innerText()).includes('确认'));
        await tap('button[data-state=open]');
        await check('−12%');
        await tap('.done');
        await check('');
        assert((await at('#metric').innerText()).includes('停止'));
        assert(await at('button[data-state=alternate]').isDisabled());
        await tap('.done');
        await tap('#proof summary');
        assert.equal(await at('#math i').count(), 220);
        assert.equal(await at('#math .out').count(), 32);
        await tap('#showRows');
        assert.equal(await at('#rows tr').count(), 32);
        await tap('[data-filter=all]');
        assert.equal(await at('#rows tr').count(), 220);
        await tap('[data-filter=settled]');
        assert.equal(await at('#rows tr').count(), 88);
        await tap('#closeRows');
        await at('#sample').selectOption('1');
        await check('+20%');
        assert((await at('#intro-text').innerText()).includes('18 笔'));
        await tap('button[data-state=alternate]');
        await check('−10%');
        await tap('#showRows');
        assert.equal(await at('#rows tr').count(), 18);
        await tap('#closeRows');
        await tap('#method summary');
        assert((await at('#snapshot').innerText()).includes('待付款也算'));
        assert((await at('#defaults').innerText()).includes('88'));
        assert.deepEqual(errors, []);
        console.log(
            engine,
            w,
            'PASS audio, film chapter, switch',
            first[1].toFixed(2),
            next[1].toFixed(2),
            'edit, delete, closure, two ledgers, no runtime errors'
        );
    } catch (e) {
        console.log(engine, w, step, errors);
        throw e;
    } finally {
        await b.close();
    }
}

if (engine === 'webkit') await visit(engine, 393, 852);
else await visit(engine, 1440, 900);
