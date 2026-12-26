// Record the running local site, including its actual Go view. Capture
// browser frames for every interaction. Still periods hold the last frame.
import { chromium } from 'playwright';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const [address, output, language = 'en', aspect = '16x9'] = process.argv.slice(2);
if (!address || !output || !['en', 'zh'].includes(language) || !['16x9', '4x5', '9x16'].includes(aspect)) {
    throw Error('Usage: node capture.mjs http://127.0.0.1:8000/ output-folder [en|zh] [16x9|4x5|9x16]');
}
const base = new URL(address);
assert(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Use a local build with public sample data');
const short = aspect === '9x16';
const portrait = aspect !== '16x9';
const viewport = short ? { width: 540, height: 960 } : portrait ? { width: 600, height: 750 } : { width: 1280, height: 720 };
const rate = 30;
const frames = fs.mkdtempSync(path.join(os.tmpdir(), 'alma-recording-'));
const file = i => path.join(frames, String(i).padStart(4, '0') + '.png');
const stem = (short ? 'ReAlma-Story-' : 'ReAlma-Demo-') + language + '-' + aspect;
fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] });
// With some Chrome versions the process can exit before Playwright receives
// its final close event. Do not let that event block a completed recording.
async function closeBrowser() {
    if (!browser.isConnected()) return;
    let timeout;
    try {
        await Promise.race([
            browser.close(),
            new Promise(resolve => {
                timeout = setTimeout(() => {
                    console.warn('Timed out waiting for Chrome to acknowledge shutdown.');
                    resolve();
                }, 8000);
            }),
        ]);
    } finally {
        clearTimeout(timeout);
    }
}
try {
    const page = await browser.newPage({ viewport, deviceScaleFactor: short ? 2 : portrait ? 1.8 : 1.5 });
    page.setDefaultTimeout(65000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const target = new URL(language === 'zh' ? 'zh/' : './', base);
    target.searchParams.set('view', short ? 'short' : 'focus');
    await page.goto(target.href, { waitUntil: 'domcontentloaded', timeout: 65000 });
    await page.evaluate(async () => {
        await Promise.all([document.fonts.ready, ...[...document.querySelectorAll('.still img')].map(img => img.decode())]);
        document.documentElement.style.scrollBehavior = 'auto';
    });
    const ready = index =>
        short
            ? page.waitForFunction(i => Number(document.getElementById('story').dataset.moment) === i, index)
            : page.waitForFunction(
                  i => {
                      const sample = document.getElementById('sample').contentDocument?.documentElement;
                      return (
                          sample?.classList.contains('fitted') &&
                          Number(sample.dataset.moment) === i &&
                          Number(document.getElementById('story').dataset.moment) === i
                      );
                  },
                  index,
                  { timeout: 82000 }
              );
    await ready(0);
    await page.waitForTimeout(700);

    // Headless screenshots omit the OS cursor. Add a pointer and a brief
    // click ring only. Every title, response and count is part of the page.
    await page.evaluate(() => {
        const pointer = document.createElement('div');
        pointer.id = 'pointer';
        pointer.style.cssText = 'position:fixed;display:none;z-index:4;pointer-events:none;top:0;left:0';
        pointer.innerHTML =
            '<svg width="24" height="30" viewBox="0 0 24 30" style="width:24px;height:30px;filter:drop-shadow(0 1px 2px #0004)"><path d="M2 2 2 24 8 18 12.5 28 17 26 12.5 16.5 21 16.5Z" stroke="white" fill="#141412" stroke-width="1.8" stroke-linejoin="round"/></svg><span style="position:absolute;display:none;width:56px;height:56px;border-radius:50%;left:-26px;top:-26px;background:#fafcff38;border:2px solid #ef3017"></span>';
        document.body.appendChild(pointer);
    });
    let n = 0;
    let x = viewport.width * 0.48,
        y = viewport.height * 0.7;
    let previews = 0;
    const snap = async () => {
        await page.screenshot({ path: file(n++), scale: 'device' });
    };
    async function hold(until, key) {
        const to = Math.round(until * rate);
        assert(n < to, 'Recording cue missed at ' + until);
        await page.waitForTimeout(140);
        await snap();
        const start = file(n - 1);
        if (key === 'opening') fs.copyFileSync(start, path.join(output, (portrait ? 'portrait-' : 'poster-') + language + '.png'));
        if (key && !portrait) fs.linkSync(start, path.join(frames, 'preview-' + previews++ + '.png'));
        for (; n < to; n++) fs.linkSync(start, file(n));
    }
    const ease = t => t * t * (3 - 2 * t);
    async function move(tx, ty, length = 15) {
        const sx = x,
            sy = y;
        for (let i = 1; i <= length; i++) {
            const t = ease(i / length);
            x = sx + (tx - sx) * t;
            y = sy + (ty - sy) * t - Math.sin(t * Math.PI) * 17;
            await page.mouse.move(x, y);
            await page.evaluate(
                ([x, y]) => {
                    const el = document.getElementById('pointer');
                    el.style.display = 'block';
                    el.style.transform = 'translate(' + (x - 2) + 'px,' + (y - 2) + 'px)';
                },
                [x, y]
            );
            await snap();
        }
    }
    async function point(selector, index = 0) {
        const box = await page.locator(selector).nth(index).boundingBox();
        await move(box.x + box.width * 0.38, box.y + box.height * 0.51);
    }
    async function click(transition = false) {
        await page.mouse.click(x, y);
        // Sample the browser's actual CSS transitions evenly on the frame clock.
        if (transition)
            await page.evaluate(() => {
                for (const a of document.getAnimations()) {
                    a.pause();
                    a.currentTime = 0;
                }
            });
        for (let i = 0; i < (transition ? 21 : 10); i++) {
            await page.evaluate(
                ({ i, transition }) => {
                    if (transition) for (const a of document.getAnimations()) a.currentTime = (i * 1000) / 30;
                    const ring = document.querySelector('#pointer span');
                    ring.style.display = i < 10 ? 'block' : 'none';
                    ring.style.opacity = String(1 - i / 10);
                    ring.style.transform = 'scale(' + (0.14 + i / 11) + ')';
                },
                { i, transition }
            );
            await snap();
        }
        await page.evaluate(() => {
            for (const a of document.getAnimations()) if (a.playState === 'paused') a.finish();
            document.querySelector('#pointer span').style.display = 'none';
            document.getElementById('pointer').style.display = 'none';
        });
        await page.mouse.move(0, 0);
    }
    async function position(selector, offset = 0) {
        return page.evaluate(
            ({ selector, offset }) => {
                const rect = document.querySelector(selector).getBoundingClientRect();
                return Math.max(0, Math.round(scrollY + rect.top + (rect.height - innerHeight) / 2 + offset));
            },
            { selector, offset }
        );
    }
    async function scroll(dest, length) {
        const from = await page.evaluate(() => scrollY);
        if (!length) await page.evaluate(y => window.scrollTo(0, y), dest);
        for (let i = 1; i <= length; i++) {
            await page.evaluate(y => window.scrollTo(0, y), Math.round(from + (dest - from) * ease(i / length)));
            await snap();
        }
    }
    if (short) {
        // Record the portrait timeline directly. Only the touch ring is
        // overlaid. Visible claims are the public page's own captions.
        await hold(4.4);
        for (const [moment, until] of [
            [1, 9],
            [2, 15],
        ]) {
            const target = await page.locator('.timeline button').nth(moment).boundingBox();
            x = target.x + target.width * 0.45;
            y = target.y + target.height * 0.5;
            await page.evaluate(
                ([x, y]) => {
                    const pointer = document.querySelector('#pointer');
                    pointer.querySelector('svg').style.display = 'none';
                    pointer.style.transform = 'translate(' + x + 'px,' + y + 'px)';
                    pointer.style.display = 'block';
                },
                [x, y]
            );
            await click(true);
            await ready(moment);
            await hold(until);
        }
        assert.equal(n, 450);
    } else {
        await hold(2.7, 'opening');
        await scroll(await position('#try'), 25);
        console.log('first check visible');
        await hold(7.1, 'evidence');
        await scroll(await position('#compare'), 23);
        await hold(12.3, 'comparison');

        // An editorial cut back to the scene selector, then an actual click.
        await scroll(0, 0);
        await hold(12.7);
        await point('.timeline button', 1);
        await click(true);
        await ready(1);
        await hold(16.7, 'noon');
        console.log('cancellation visible');
        await scroll(await position('#try'), 23);
        await hold(19.1, 'cancel');
        const box = await page.locator('#sample').boundingBox();
        await move(box.x + box.width * 0.81, box.y + 46);
        await click();
        await ready(2);
        console.log('new chat visible');
        await hold(22, 'restart');
        await scroll(await position('#compare'), 0);
        await hold(22.3);
        await point('#method summary');
        await click();
        assert(await page.locator('#method').evaluate(el => el.open));
        await scroll(await position('#compare'), 0);
        assert(await page.locator('#method table').isVisible());
        await hold(26.9, 'counts');
        await scroll(0, 0);
        await ready(2);
        await hold(30, 'dusk');
        assert.equal(n, 900);
    }
    assert.deepEqual(errors, []);
    console.log(stem, 'captured');
    // Stop the sample's WebAssembly event loop before the browser exits.
    await page.goto('about:blank', { waitUntil: 'commit' }).catch(() => {});
    await page.close().catch(() => {});
    console.log(stem, 'encoding');
    const encode = (...args) => promisify(execFile)('ffmpeg', ['-nostdin', '-hide_banner', '-loglevel', 'error', '-y', ...args]);
    await encode(
        '-framerate',
        String(rate),
        '-i',
        path.join(frames, '%04d.png'),
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-crf',
        '16',
        '-threads',
        '5',
        '-preset',
        'fast',
        '-movflags',
        '+faststart',
        '-an',
        path.join(output, stem + '.mp4')
    );
    if (!portrait) {
        await encode(
            '-framerate',
            '1/2',
            '-i',
            path.join(frames, 'preview-%d.png'),
            '-filter_complex',
            'scale=900:-2:flags=lanczos,split[s0][s1];[s0]palettegen=stats_mode=single[p];[s1][p]paletteuse=new=1:dither=bayer:bayer_scale=4',
            '-loop',
            '0',
            path.join(output, 'demo-' + language + '.gif')
        );
    }
    console.log(stem, n, 'frames');
} finally {
    fs.rmSync(frames, { force: true, recursive: true });
    await closeBrowser();
}
// This is a standalone CLI. A disconnected Chrome transport may keep
// an idle IPC handle after all frames have been written and verified.
process.exit(0);
