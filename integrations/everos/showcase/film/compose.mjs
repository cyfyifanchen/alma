// 720 frames. All cuts follow the original 24-second score.
// Only the ray-traced object moves in space. Portraits are photographic plates.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { createCanvas, GlobalFonts, loadImage, Path2D } from '@napi-rs/canvas';

const [lang, format, plates, faces, out, proof] = process.argv.slice(2);
if (!['zh', 'en'].includes(lang) || !['16x9', '9x16'].includes(format) || !out)
    throw Error('Expected zh|en 16x9|9x16 plate-dir static-font-dir out-dir [--proof]');
const home = fileURLToPath(new URL('.', import.meta.url));
const zh = lang === 'zh', tall = format === '9x16';
const w = tall ? 1080 : 1920, h = tall ? 1920 : 1080;
const paper = '#f5f2eb', ink = '#0b0b0b', red = '#ed2b13';
const canvas = createCanvas(w, h), c = canvas.getContext('2d');
const x = tall ? 78 : 102;
const max = w - x * 2;
const name = 'ReAlma-Film-' + lang + '-' + format;
mkdirSync(out, { recursive: true });

for (const [key, alias] of [['manrope', 'Latin'], ['noto-sc', 'Cjk']]) {
    for (const weight of [600, 800]) {
        if (!GlobalFonts.registerFromPath(join(faces, key + '-' + weight + '.ttf'), alias + weight))
            throw Error('Missing font ' + key);
    }
}
const photo = (id) => loadImage(join(home, '../art', id + '.webp'));
const [face, night] = await Promise.all([photo(tall ? 'portrait' : 'afterimage'), photo('silence')]);
const paths = (file) => [...readFileSync(join(home, '..', file + '.svg'), 'utf8')
    .matchAll(/<path[^>]+?d="([^"]+)"/g)].map(p => new Path2D(p[1]));
const letters = paths('wordmark'), icon = paths('mark');
if (letters.length !== 6 || icon.length !== 2) throw Error('Unexpected SVG geometry');
const clamp = v => Math.max(0, Math.min(1, v));
const ease = u => 1 - (1 - clamp(u)) ** 4;
const smooth = u => (3 - 2 * clamp(u)) * clamp(u) ** 2;
const local = (cn, en) => zh ? cn : en;
const cover = (im, left, top, width, height, anchor = .5) => {
    const scale = Math.max(width / im.width, height / im.height);
    c.drawImage(im, anchor * (im.width - width / scale), (im.height - height / scale) * .5,
        width / scale, height / scale, left, top, width, height);
};
function clip(l, t, width, height, draw) {
    c.save();
    c.beginPath();
    c.rect(l, t, width, height);
    c.clip();
    draw();
    c.restore();
}
function rect(l, t, width, height, color) {
    c.fillStyle = color;
    c.fillRect(l, t, width, height);
}
function dot(l, t, r, color) {
    if (r <= 0) return;
    c.fillStyle = color;
    c.beginPath();
    c.arc(l, t, r, 0, Math.PI * 2);
    c.fill();
}
function type(size, heavy, kern) {
    const wt = heavy ? '800' : '600';
    c.font = wt + ' ' + size + 'px Latin' + wt + ', Cjk' + wt;
    c.letterSpacing = (size * kern) + 'px';
}
function text(str, l, b, size, color, limit = max, heavy = true, kern) {
    kern ??= /[\u3000-\u9fff]/.test(str) ? -.034 : -.049;
    type(size, heavy, kern);
    const width = c.measureText(str).width;
    if (width > limit) type(size * limit / width, heavy, kern);
    c.fillStyle = color;
    c.fillText(str, l, b);
    return c.measureText(str).width;
}
function lift(str, l, b, size, color, limit, age, bold = true) {
    if (age < 0) return;
    const delta = (1 - ease(age / 12)) * size * 1.38;
    clip(l - 8, b - size * 1.04, limit + 16, size * 1.31,
        () => text(str, l, b + delta, size, color, limit, bold));
}
function mark(l, top, size, color) {
    c.save();
    c.translate(l, top);
    c.scale(size / 64, size / 64);
    c.fillStyle = color;
    for (const p of icon) c.fill(p, 'evenodd');
    c.restore();
}
function logo(l, top, width, start, endCard = false) {
    c.save();
    c.translate(l, top);
    c.scale(width / 765, width / 765);
    const show = endCard ? start - 20 : start - 16;
    for (let i = 0; i < 6; i++) {
        const age = i < 2 && !endCard ? 20 : show - i * 1.5;
        if (age < 0) continue;
        clip(0, -1, 770, 156, () => {
            c.translate(i === 5 ? 5 : 0, (1 - ease(age / 14)) * 162);
            c.fillStyle = ink;
            c.fill(letters[i], 'evenodd');
        });
    }
    for (const [i, pos] of [58, 135].entries()) {
        const age = start - i * 18;
        if (age >= 0) dot(263, pos, 18 + 9 * (1 - ease(age / 12)), red);
    }
    c.restore();
}
function brandline(l, b, size) {
    mark(l, b - size, size, red);
    text('Alma  ×  EverOS', l + size * 1.32, b - 5, size * .72, ink);
}
function opening(f) {
    cover(face, 0, 0, w, h);
    brandline(x, tall ? 162 : 146, tall ? 54 : 50);
    const width = tall ? max - 20 : 678;
    logo(x, tall ? 220 : 376, width, f);
    const tag = zh ? ['你改了主意，她也记得。'] : ['She remembers when', 'you change your mind.'];
    const y = tall ? 510 : 606;
    const sz = tall ? 66 : 51;
    tag.forEach((line, i) => lift(line, x, y + (sz * 1.08 * i), sz, ink, width, f - 34 - i * 3));
}
function label(time, label, top, color, accent) {
    const sz = tall ? 40 : 36;
    const width = text(time, x, top, sz, color, max, true, -.02);
    rect(x + width + 28, top - sz * .43, 56, 4, accent);
    text(label, x + width + 114, top, sz, color, max - width - 114, true, -.019);
}
function greeting(f) {
    rect(0, 0, w, h, ink);
    const n = f - 72;
    const margin = tall ? 245 : 146;
    label('08:05', local('新对话', 'New chat'), margin, paper, red);
    const baseline = tall ? 1014 : 685;
    const font = zh ? (tall ? 490 : 493) : (tall ? 226 : 388);
    const start = zh ? x - font * .027 : x - font * .053;
    const width = text(local('早', 'Morning'), start, baseline, font, paper, max * .92);
    if (n >= 7) {
        const r = font * .063 * (1 + .4 * (1 - ease((n - 7) / 12)));
        dot(start + width + font * .1, baseline - (zh ? -.006 : .065) * font, r, red);
    }
    const lines = zh ? ['原版这次只读到了这句问候。'] :
        tall ? ['The original check-in', 'only saw my greeting.'] : ['The original check-in only saw my greeting.'];
    const base = tall ? 1476 : 953;
    lines.forEach((s, i) => lift(s, x, base + i * 74, tall ? 60 : 51, paper, max, n - 12 - 3 * i, false));
    const right = w - x;
    // A group of fine glass edges advances with the score's ticks.
    for (let i = 0; i < 8; i++) {
        const a = n - i * 9;
        const xx = right - 28 * (7 - i);
        rect(xx, margin - 33, 3, 34 + 14 * ease(a / 5), a < 0 ? '#454441' : a < 9 ? red : paper);
    }
}

async function memory(f) {
    const n = f - 144;
    const side = tall ? 1050 : 1060;
    rect(0, 0, w, h, paper);
    const plate = String(Math.round(n * 1.15)).padStart(3, '0');
    const shot = await loadImage(join(plates, plate + '.jpg'));
    if (tall) cover(shot, 0, h - side, w, side);
    else cover(shot, w - side, 0, side, h);
    const limit = tall ? max - 24 : w - side - x - 60;
    const header = tall ? 156 : 145;
    label('09:30', n < 87 ? local('接上 EverOS', 'With EverOS') :
        local('她还记得我习惯分三列', 'My usual three columns'), header, ink, red);
    if (n < 87) {
        const y = tall ? 539 : 645;
        const sz = tall ? 330 : 253;
        const swapped = smooth((n - 25) / 13);
        const date = n < 32 ? local('12 月 24 日', 'Dec 24') : local('12 月 25 日', 'Dec 25');
        text(date, x, y - sz * .85, tall ? 58 : 57, ink, limit);
        for (const [i, time] of ['10:00', '11:00'].entries()) {
            const by = y + (i - swapped) * sz;
            clip(x - 6, y - sz * .78, limit + 16, sz * .87,
                () => text(time, x - 6, by, sz, i ? red : ink, limit, true, -.066));
        }
        const rule = ease((n - 15) / 9) * (1 - smooth((n - 25) / 7));
        rect(x - 5, y - sz * .375, rule * limit, 11, red);
        const rows = zh ? ['她记得复盘改了时间。'] :
            tall ? ['She remembered the new time.'] : ['She remembered', 'the new time.'];
        rows.forEach((s, i) => lift(s, x, (tall ? 703 : 870) + i * 72, 62, ink, limit, n - 31 - 4 * i));
        return;
    }
    const j = n - 87, labels = zh ? ['访问', '注册', '付费'] : ['Visits', 'Signups', 'Payments'];
    const base = tall ? 326 : 350;
    const size = tall ? 132 : 136;
    labels.forEach((str, i) => {
        const y = base + size * 1.055 * i;
        const delay = j - i * 9;
        const start = x + 66;
        if (delay >= 0) dot(x + 17, y - size * .334, 15 * ease((delay + 2) / 8), i === 2 ? red : ink);
        lift(str, start, y, size, i === 2 ? red : ink, limit - 66, delay);
    });
    const copy = zh ? ['《指标手册》', '只统计已结算的订单。'] :
        ['Metrics handbook', 'Count settled payments only.'];
    copy.forEach((s, i) => lift(s, x - (zh && i === 0 ? 22 : 0), (tall ? 723 : 872) + i * 64,
        i ? 49 : 36, i ? ink : '#56544e', limit, j - 35 - i * 4, i !== 0));
}
function cancel(f) {
    const n = f - 342;
    rect(0, 0, w, h, red);
    label('10:05', local('我说', 'My message'), tall ? 228 : 155, ink, paper);
    const words = zh ? ['增长复盘', '取消了。'] :
        tall ? ['The growth', 'review was', 'cancelled.'] : ['The growth review', 'was cancelled.'];
    const sz = zh ? (tall ? 209 : 262) : (tall ? 163 : 188);
    const top = tall ? (zh ? 840 : 765) : 501;
    words.forEach((line, i) => {
        const b = top + i * sz * 1.1;
        lift(line, x - sz * .037, b, sz, i === words.length - 1 ? paper : ink, max, n + 5 - 10 * i);
    });
    // The clock grid contracts into a fine line. Hard-cut to the still at the rest.
    const endY = tall ? 1490 : 944;
    const count = tall ? 52 : 84;
    const width = max / count;
    for (let i = 0; i < count; i++) {
        const age = n - 34 - 23 * i / count;
        const height = 4 + (i % 6 === 0 ? 50 : 18) * (1 - smooth(age / 20));
        const wid = 3 + (width - 2) * ease(age / 18);
        rect(x + width * i, endY - height, wid, height, ink);
    }
}
function silence(f) {
    const n = f - 420;
    if (tall) {
        rect(0, 0, w, h, '#0a0a0a');
        const top = 671;
        cover(night, 0, top, w, h - top, 1);
        const fade = c.createLinearGradient(0, top, 0, top + 243);
        fade.addColorStop(0, '#0a0a0a');
        fade.addColorStop(1, '#0a0a0a00');
        rect(0, top, w, 244, fade);
    } else cover(night, 0, 0, w, h, .5);

    const limit = tall ? max : 928;
    const first = n < 91;
    const base = tall ? 176 : 149;
    if (first) {
        label('13:30', '17:30', base, paper, red);
        c.save();
        c.globalAlpha = ease((n - 5) / 28);
        const head = local('她没再提。', 'She let it go.');
        text(head, x - 8, tall ? 438 : 586, tall ? 162 : 169, paper, limit);
        c.globalAlpha = ease((n - 27) / 22);
        const lines = zh ? ['换了对话，取消依然有效。'] :
            ['Even in a new chat.'];
        lines.forEach((s, i) => text(s, x, (tall ? 567 : 721) + i * 64, 53, paper, limit, false));
        c.restore();
    } else {
        const m = n - 91;
        text(local('模拟回放   /   模型生成请求数', 'Replay   /   Generation requests'), x, base, 45, paper, limit);
        const b = tall ? 535 : 625;
        text('3', x - 13, b, 367, paper);
        const line = x + 277;
        const reach = 217 * ease((m + 2) / 19);
        rect(line, b - 134, reach, 15, paper);
        c.save();
        c.translate(line + reach, b - 126.5);
        c.scale(ease((m + 2) / 19), ease((m + 2) / 19));
        c.beginPath();
        c.moveTo(-57, -64);
        c.lineTo(10, 0);
        c.lineTo(-57, 64);
        c.lineWidth = 16;
        c.strokeStyle = paper;
        c.stroke();
        c.restore();
        lift('1', x + 555, b, 367, red, 248, m - 7);
        const y = b + (tall ? 101 : 119);
        text(local('原版', 'Original'), x, y, 46, paper, 250);
        text(local('只跟进待办', 'Plans only'), x + 521, y, 46, paper, 374);
        text(local('「只跟进待办」默认关闭。', 'Plans only is opt-in.'), x - (zh ? 14 : 0),
            y + 98, 36, '#d6d4cc', limit, false);
    }
}
function closing(f) {
    const n = f - 612;
    rect(0, 0, w, h, paper);
    const size = tall ? 904 : 1360;
    const l = (w - size) / 2;
    const t = tall ? 753 : 358;
    logo(l, t, size, n, true);
    if (n >= 28) {
        c.save();
        c.globalAlpha = ease((n - 28) / 19);
        const width = tall ? 365 : 315;
        brandline((w - width) / 2, tall ? 622 : 249, tall ? 58 : 50);
        const url = 'cyfyifanchen.github.io/alma/' + (zh ? 'zh/' : '');
        const pixel = tall ? 43 : 44;
        type(pixel, true, -.026);
        text(url, (w - c.measureText(url).width) / 2, tall ? 1111 : 790, pixel, ink, max, true, -.026);
        c.restore();
    }
}
async function frame(n) {
    c.save();
    if (n < 72) opening(n);
    else if (n < 144) greeting(n);
    else if (n < 342) await memory(n);
    else if (n < 420) cancel(n);
    else if (n < 612) silence(n);
    else closing(n);
    c.restore();
}


if (proof) {
    const picks = [2, 28, 53, 111, 152, 169, 204, 249, 312, 391, 474, 560, 616, 633, 656, 703];
    const width = tall ? 320 : 576;
    const height = Math.round(width * h / w);
    const sheet = createCanvas(4 * (width + 5), 4 * (height + 5));
    const p = sheet.getContext('2d');
    p.fillStyle = '#606060';
    p.fillRect(0, 0, sheet.width, sheet.height);
    for (const [i, n] of picks.entries()) {
        await frame(n);
        p.drawImage(canvas, (i % 4) * (width + 5), Math.floor(i / 4) * (height + 5), width, height);
    }
    writeFileSync(join(out, lang + '-' + format + '.jpg'), sheet.toBuffer('image/jpeg', 95));
} else {
    const ffmpeg = spawn('ffmpeg', ['-nostdin', '-hide_banner', '-v', 'error', '-y',
        '-f', 'rawvideo', '-pix_fmt', 'rgba', '-video_size', w + 'x' + h, '-r', '30', '-i', 'pipe:0',
        '-i', join(home, 'Glass.flac'), '-map', '0:v', '-map', '1:a', '-af', 'volume=3.6dB',
        '-c:a', 'aac', '-b:a', '224k', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-threads', '4',
        '-preset', 'fast', '-crf', '16', '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
        '-colorspace', 'bt709', '-color_trc', 'bt709', '-color_primaries', 'bt709',
        '-metadata', 'title=Re:Alma', '-movflags', '+faststart', '-t', '24', join(out, name + '.mp4')],
        { stdio: ['pipe', 'inherit', 'inherit'] });
    const closed = once(ffmpeg, 'close');
    for (let n = 0; n < 720; n++) {
        await frame(n);
        const pixels = canvas.data();
        if (!ffmpeg.stdin.write(pixels)) await once(ffmpeg.stdin, 'drain');
    }
    ffmpeg.stdin.end();
    const [code] = await closed;
    if (code !== 0) throw Error('FFmpeg failed with exit ' + code);
    console.log(name + ' 720 frames');
}
