// Record the running article and MyGo view with Playwright. Capture an
// actual browser frame for every interaction. Hold unchanged frames to read.
import { chromium } from 'playwright';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const [address, output, language = 'en', aspect = '16x9'] = process.argv.slice(2);
if (!address || !output || !['en', 'zh'].includes(language) || !['16x9', '4x5'].includes(aspect)) {
    throw Error('Usage: node capture.mjs http://127.0.0.1:8000/ output-folder [en|zh] [16x9|4x5]');
}
const base = new URL(address);
assert(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Record a local, isolated showcase');
const portrait = aspect === '4x5';
const viewport = portrait ? { width: 720, height: 900 } : { width: 1440, height: 810 };
const rate = 30;
const frames = fs.mkdtempSync(path.join(os.tmpdir(), 'checkin-capture-'));
const file = i => path.join(frames, String(i).padStart(4, '0') + '.png');
const stem = 'Alma-EverOS-EP02-' + language + '-' + aspect;
fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] });
try {
    const page = await browser.newPage({ viewport, deviceScaleFactor: portrait ? 1.5 : 4 / 3, reducedMotion: 'reduce' });
    await page.goto(new URL(language === 'zh' ? 'zh/' : './', base).href);
    await page.locator('#next:enabled').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(520);
    assert.equal(await page.locator('.story').getAttribute('data-moment'), '0');
    assert((await page.locator('#sample').boundingBox()).width > 500);
    // Headless screenshots omit the OS cursor. Only the pointer and click
    // indicator are added here. No sample content or counters are injected.
    await page.evaluate(() => {
        const pointer = document.createElement('div');
        pointer.id = 'pointer';
        pointer.style.cssText = 'position:fixed;display:none;z-index:999;pointer-events:none;top:0;left:0';
        pointer.innerHTML =
            '<svg width="24" height="30" viewBox="0 0 24 30" style="filter:drop-shadow(0 1px 2px #1223)"><path d="M2 2 2 24 8 18 12.5 28 17 26 12.5 16.5 21 16.5Z" stroke="white" fill="#0b211c" stroke-width="1.8" stroke-linejoin="round"/></svg><span style="position:absolute;display:none;width:60px;height:60px;border-radius:50%;left:-28px;top:-28px;background:#8adc9f33;border:2px solid #3b9561"></span>';
        document.body.appendChild(pointer);
    });
    let next = 0;
    const snap = async (hold = 1) => {
        const start = file(next++);
        await page.screenshot({ path: start, scale: 'device' });
        for (let i = 1; i < hold; i++) fs.linkSync(start, file(next++));
    };
    const ease = n => n * n * (3 - 2 * n);
    let x = viewport.width * (portrait ? 0.21 : 0.51),
        y = viewport.height * 0.42;
    async function point(toX, toY, length) {
        const startX = x,
            startY = y;
        for (let i = 1; i <= length; i++) {
            const n = ease(i / length);
            x = startX + (toX - startX) * n;
            y = startY + (toY - startY) * n - 13 * Math.sin(Math.PI * n);
            await page.mouse.move(x, y);
            await page.evaluate(
                ({ x, y }) => {
                    const el = document.getElementById('pointer');
                    el.style.display = 'block';
                    el.style.transform = 'translate(' + (x - 2) + 'px,' + (y - 2) + 'px)';
                },
                { x, y }
            );
            await snap();
        }
    }
    async function choose(index) {
        const bounds = await page.locator('#sample').boundingBox();
        const padding = bounds.width < 520 ? 12 : 22;
        const step = (bounds.width - 2 * padding + 6) / 3;
        await point(bounds.x + padding + (index + 0.67) * step, bounds.y + padding + 32, 22);
        await page.mouse.down();
        await snap(3);
        await page.mouse.up();
        await page.locator('.story[data-moment="' + index + '"]').waitFor({ timeout: 5000 });
        await page.waitForTimeout(160);
        for (let i = 0; i < 12; i++) {
            await page.evaluate(n => {
                const halo = document.querySelector('#pointer span');
                halo.style.display = 'block';
                halo.style.opacity = String(1 - n);
                halo.style.transform = 'scale(' + (0.16 + n * 0.95) + ')';
            }, i / 11);
            await snap();
        }
    }
    async function read(id, length) {
        const [start, end] = await page.evaluate(selector => {
            const box = document.getElementById(selector).getBoundingClientRect();
            return [scrollY, Math.round(scrollY + box.y + (box.height - innerHeight) / 2)];
        }, id);
        for (let i = 1; i <= length; i++) {
            await page.evaluate(top => window.scrollTo({ top, behavior: 'instant' }), Math.round(start + ease(i / length) * (end - start)));
            await snap();
        }
    }
    await snap(129);
    fs.copyFileSync(file(0), path.join(output, portrait ? 'portrait-' + language + '.png' : 'poster-' + language + '.png'));
    await choose(1);
    await snap(115);
    await choose(2);
    await snap(102);
    await point(viewport.width - 7, viewport.height * 0.41, 16);
    await page.evaluate(() => document.getElementById('pointer').remove());
    await snap(8);
    const stop = next;
    await read('compare', 29);
    await snap(222);
    await read('method', 29);
    await snap(rate * 30 - next);
    assert.equal(next, 900);
    await page.close();
    await browser.close();
    const encode = (...args) =>
        promisify(execFile)('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-framerate', String(rate), '-i', path.join(frames, '%04d.png'), ...args]);
    await encode(
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-preset',
        'medium',
        '-crf',
        '15',
        '-movflags',
        '+faststart',
        '-an',
        path.join(output, stem + '.mp4')
    );
    if (!portrait) {
        await encode(
            '-filter_complex',
            'trim=end_frame=' +
                stop +
                ',setpts=PTS*.78,fps=10,scale=890:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle',
            '-loop',
            '0',
            path.join(output, 'demo-' + language + '.gif')
        );
    }
    console.log(stem, next, 'frames', stop, 'sample frames');
} finally {
    fs.rmSync(frames, { force: true, recursive: true });
    if (browser.isConnected()) await browser.close();
}
