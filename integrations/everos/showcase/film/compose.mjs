// A day by the sea. 24 seconds @ 30 fps. Each illustration has its own
// composition for a phone and for a wide screen. There is no camera warp.
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { createCanvas, GlobalFonts, loadImage, Path2D } from '@napi-rs/canvas';

const [lang, format, frames, faces, out, proof] = process.argv.slice(2);
if (!['zh', 'en'].includes(lang) || !['16x9', '9x16'].includes(format) || !out)
    throw Error('Expected zh|en 16x9|9x16 frame-directory static-font-dir out-dir [--proof]');
const home = fileURLToPath(new URL('.', import.meta.url));
const zh = lang === 'zh',
    tall = format === '9x16';
const w = tall ? 1080 : 1920,
    h = tall ? 1920 : 1080;
const canvas = createCanvas(w, h),
    c = canvas.getContext('2d');
const x = tall ? 82 : 128,
    max = tall ? w - 2 * x : 908;
const name = 'ReAlma-Film-' + lang + '-' + format;
mkdirSync(out, { recursive: true });
for (const [key, alias] of [
    ['manrope', 'Latin'],
    ['noto-sc', 'Cjk'],
    ['eb-garamond', 'Harbor'],
]) {
    for (const weight of [450, 540, 650]) {
        if (!GlobalFonts.registerFromPath(join(faces, key + '-' + weight + '.ttf'), alias + weight)) throw Error('Missing font ' + key);
    }
}
const photo = id => loadImage(join(home, '../art', id + '.webp'));
const [morning, noon, dusk] = await Promise.all([photo(tall ? 'portrait' : 'morning'), photo('noon'), photo('dusk')]);
const copy = zh
    ? [
          ['09:30', '新的对话', '我只说了声早。', '上周，我把增长复盘改了时间。'],
          ['09:30', '跨对话记忆', '上午十一点。', '她记得新时间，', '也记得我的报表要分三列。'],
          ['10:05', '计划有变', '我取消了复盘。', '下午一点半，她跳过了那次问候。'],
          ['17:30', '又一个新对话', '她没再提。', '我说「我回来了」。', '那场复盘依然是取消状态。'],
      ]
    : [
          ['09:30', 'A new chat', '“Morning.”', 'Last week, I moved the growth review.'],
          ['09:30', 'Across chats', 'Eleven o’clock.', 'She remembered the new time', 'and my three-column report.'],
          ['10:05', 'A change of plans', 'I called it off.', 'She skipped the 1:30 PM check-in.'],
          ['17:30', 'Another chat', 'Still quiet.', 'I said, “Back at my desk.”', 'Alma remembered the review was off.'],
      ];
const clamp = v => Math.max(0, Math.min(1, v));
const ease = t => 1 - (1 - clamp(t)) ** 4;
const smooth = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
const { sin, cos, PI } = Math;
const tau = PI * 2,
    paper = '#fffcf0';
const mod = (x, n) => ((x % n) + n) % n;
const noise = k => mod(sin(51.03 * k + 3.9) * 26718.387, 1);
function rect(left, top, width, height, color) {
    c.fillStyle = color;
    c.fillRect(left, top, width, height);
}
function glow(a, b, r, col) {
    const g = c.createRadialGradient(a, b, 0, a, b, r);
    g.addColorStop(0, col);
    g.addColorStop(1, col.slice(0, 7) + '00');
    rect(a - r, b - r, r * 2, r * 2, g);
}
function dot(a, b, r, col) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(a, b, r, 0, tau);
    c.fill();
}
function wash(a, b, d, e, stops) {
    const g = c.createLinearGradient(a, b, d, e);
    for (const [k, v] of stops) g.addColorStop(k, v);
    rect(0, 0, w, h, g);
}
function text(s, left, base, size, limit = max, face = 'Latin', wt = 540, tracking = 0, color = paper) {
    const type = px => {
        c.font = px + 'px ' + face + wt + ', Cjk' + wt;
        c.letterSpacing = px * tracking + 'px';
    };
    type(size);
    const m = c.measureText(s).width;
    if (m > limit) type((size * limit) / m);
    c.fillStyle = color;
    c.fillText(s, left, base);
    return c.measureText(s).width;
}
function enter(t, draw, dy = 20) {
    if (t <= 0) return;
    c.save();
    c.translate(0, dy * (1 - ease(t / 18)));
    c.globalAlpha *= smooth(t / 12);
    draw();
    c.restore();
}
const petal = new Path2D('M0 -1C-5 -6 -11 -12 -8 -18.4Q-5 -23.7 0 -22Q5 -23.7 8 -18.4C11 -12 5 -6 0 -1Z');
function flower(a, b, size, progress = 1) {
    c.save();
    c.translate(a, b);
    c.scale(size / 48, size / 48);
    for (let i = 0; i < 5; i++) {
        const t = ease(progress * 1.23 - i * 0.056);
        c.save();
        c.rotate((i * tau) / 5 - (1 - t) * 0.54);
        c.scale(0.45 + 0.55 * t, t);
        c.fillStyle = '#f35539';
        c.fill(petal);
        c.restore();
    }
    dot(0, 0, 4 * ease(progress * 2), '#ffe997');
    c.restore();
}
function brand() {
    const y = tall ? 147 : 93,
        size = tall ? 53 : 50;
    flower(x + size / 2, y, size);
    text('Alma × EverOS', x + size + 17, y + size * 0.257, size * 0.703, 530, 'Latin', 650, -0.04);
}
// Seeded tumbling petals. Each has a bent surface and a spinning local basis.
// Wind is leftward with a small vertical eddy. Depth controls apparent speed.
function breeze(t) {
    for (let i = 0; i < 19; i++) {
        const d = 0.68 + noise(i + 0.6) * 0.95;
        const u = 1.14 - mod(noise(i) * 1.32 + t * (0.1 + 0.032 * d), 1.43);
        const X = u * w,
            Y = h * ((tall ? 0.55 : 0.57) + noise(44 + i) * 0.42 + 0.04 * sin(t * 2.4 + i) - 0.022 * t);
        const dz = Math.hypot((X / w - (tall ? 0.65 : 0.765)) / 0.19, (Y / h - (tall ? 0.68 : 0.375)) / (tall ? 0.125 : 0.245));
        c.save();
        c.globalAlpha *= smooth((dz - 0.92) / 0.47);
        const az = 0.6 * sin(t + i * 1.1) - 0.53;
        const spin = t * (4.1 / d) + i * 1.27,
            span = 17 * d;
        function point(a, b) {
            const x0 = span * a,
                y0 = span * 0.42 * b,
                z0 = span * (0.23 * a * a + 0.09 * b * b);
            const r = y0 * cos(spin) - z0 * sin(spin);
            const k = 1 / (1 + (z0 * cos(spin) + y0 * sin(spin)) / 800);
            return [X + k * (x0 * cos(az) - r * sin(az)), Y + k * (x0 * sin(az) + r * cos(az))];
        }
        for (const half of [-1, 1]) {
            c.beginPath();
            c.moveTo(...point(-1, 0));
            c.quadraticCurveTo(...point(-0.42, half), ...point(0.45, half * 0.7));
            c.quadraticCurveTo(...point(0.86, half * 0.64), ...point(1, 0));
            c.quadraticCurveTo(...point(0.18, 0), ...point(-1, 0));
            c.fillStyle = half === 1 ? (cos(spin) > 0 ? '#ff9455' : '#ff633b') : '#ed4829';
            c.fill();
        }
        c.restore();
    }
}
function twilight(t) {
    c.save();
    for (let i = 0; i < 164; i++) {
        const a = noise(i) * w,
            b = noise(i + 173) * h * (tall ? 0.58 : 0.43);
        const k = (0.53 + 0.45 * cos(i * 13 + t * 1.63)) ** 2;
        c.globalAlpha = k;
        dot(a, b, 0.71 + noise(i + 0.1) * 1.16, '#fffada');
        if (i % 7 === 0) glow(a, b, 9 * k + 0.01, '#ffea97a4');
    }
    c.restore();
}
function place(im, index) {
    c.save();
    if (tall && index > 0) {
        const night = index === 3;
        const sky = night ? '#081844' : index === 1 ? '#014e86' : '#02578c';
        rect(0, 0, w, h, sky);
        const box = index === 1 ? 1252 : 1314;
        const scale = box / im.height,
            anchor = [0, 0.445, 0.884, 0.851][index];
        const cut = w / scale;
        c.drawImage(im, (im.width - cut) * anchor, 0, cut, im.height, 0, h - box, w, box);
        wash(0, h - box, 0, h - box + 455, [
            [0, sky],
            [0.3, sky + 'df'],
            [1, sky + '00'],
        ]);
        wash(0, 0, w, h * 0.64, [
            [0, '#031b4c4a'],
            [1, '#00266a00'],
        ]);
    } else {
        const z = Math.max(w / im.width, h / im.height) * (index === 1 ? 1.083 : 1);
        const a = index === 1 ? 0.75 : 0.54;
        c.drawImage(im, (im.width - w / z) * a, (im.height - h / z) / 2, w / z, h / z, 0, index === 1 ? 105 : 0, w, h);
        if (index === 1) {
            wash(0, 105, 0, 455, [
                [0, '#005d94'],
                [0.27, '#005785d8'],
                [1, '#003c6f00'],
            ]);
        }
        if (!tall) {
            wash(0, 0, w * 0.78, 0, [
                [0, index === 1 ? '#03285589' : '#04194460'],
                [0.51, '#082d5e34'],
                [1, '#09225400'],
            ]);
            wash(0, 0, 0, h, [
                [0, '#052c4818'],
                [0.59, '#0c255c00'],
                [1, '#0720462e'],
            ]);
        }
    }
    c.restore();
}
function story(index, t) {
    const [stamp, label, title, ...lines] = copy[index];
    const top = tall ? 357 : index === 1 ? 101 : 288;
    const rail = index === 1;
    const textY = top + (tall ? 171 : rail ? 129 : 154);
    const limit = tall ? max : rail ? 824 : index === 2 ? 919 : 854;
    const bodySize = tall ? 49 : rail ? 41 : 45;
    c.save();
    c.shadowColor = rail ? '#02224a8a' : '#00235055';
    c.shadowBlur = rail ? 17 : 12;
    c.shadowOffsetY = 2;
    enter(index === 0 ? t + 14 : t + 5, () => {
        const sw = text(stamp, x, top, tall ? 41 : 34, 190, 'Latin', 650, 0.053);
        rect(x + sw + 25, top - (tall ? 16 : 13), tall ? 72 : 61, 1.75, '#fffdf3c9');
        text(label, x + sw + (tall ? 123 : 112), top - 1, tall ? 36 : 31, 555, 'Latin', 540, zh ? 0.06 : 0.008);
    });
    enter(
        index === 0 ? t + 10 : t,
        () => {
            text(
                title,
                x - (index === 0 && !zh ? 20 : 3),
                textY,
                zh ? (tall ? 124 : 119) : tall ? 164 : 156,
                limit,
                'Harbor',
                zh ? 540 : 450,
                zh ? 0.014 : -0.033
            );
        },
        32
    );
    lines.forEach((line, i) =>
        enter(t - 15 - i * 9, () => {
            text(line, x, textY + (tall ? 116 : rail ? 77 : 94) + i * (tall ? 77 : 63), bodySize, limit + 14, 'Latin', 540, zh ? 0.03 : -0.021);
        })
    );
    c.restore();
}
function proofline(age) {
    c.save();
    if (tall)
        wash(0, h * 0.74, 0, h, [
            [0, '#02183100'],
            [1, '#02122beb'],
        ]);
    else
        wash(0, h * 0.58, 0, h, [
            [0, '#03173300'],
            [1, '#041333c7'],
        ]);
    const a = tall ? h - 298 : h - 180;
    enter(age - 51, () => {
        text(zh ? '生成请求   3 → 1' : 'Generation requests   3 → 1', x, a, tall ? 60 : 56, max, 'Harbor', 540, 0.005);
    });
    enter(age - 56, () => {
        text(
            zh ? '模拟回放  ·  原版与「只跟进待办」对比' : 'Sample replay  ·  Original vs. Plans only',
            x,
            a + (tall ? 74 : 59),
            tall ? 37 : 31,
            max,
            'Latin',
            540,
            0.01,
            '#f2f5f8'
        );
    });
    c.restore();
}
function closing(t) {
    const cy = tall ? 618 : 430;
    c.save();
    c.textAlign = 'center';
    flower(w / 2, cy - 136, tall ? 125 : 112, t / 24);
    enter(t - 3, () => text('Alma × EverOS', w / 2, cy + 74, tall ? 146 : 157, w - 140, 'Harbor', 450, -0.041));
    enter(t - 10, () => text(zh ? 'Re:Alma  ·  海边的一天' : 'Re:Alma  ·  A day by the sea', w / 2, cy + 184, tall ? 45 : 41, w - 110, 'Latin', 540, 0.015));
    enter(t - 17, () => text('cyfyifanchen.github.io/alma/' + (zh ? 'zh/' : ''), w / 2, cy + (tall ? 349 : 304), tall ? 43 : 39, w - 120, 'Latin', 540, 0.003));
    c.restore();
}
async function frame(n) {
    c.save();
    const index = n < 131 ? 0 : n < 303 ? 1 : n < 447 ? 2 : 3;
    const t = n - [0, 131, 303, 447][index];
    const im = index === 1 ? await loadImage(join(frames, String(34 + t).padStart(3, '0') + '.jpg')) : [morning, null, noon, dusk][index];
    place(im, index);
    if (index === 0) {
        breeze(t / 30);
        brand();
        glow(w * 0.44, h * 0.93, w * 0.34, '#fff98e18');
    }
    if (index === 2) {
        // Reflected pinpoints below the cape and a pair of gulls on the wind.
        if (!tall) {
            c.save();
            for (let j = 0; j < 240; j++) {
                const k = Math.max(0, cos(j * 1.3 + t * 0.13)) ** 9;
                if (k < 0.04) continue;
                c.globalAlpha = k;
                const a = noise(j) * w * 0.37,
                    b = (0.86 + noise(j + 183) * 0.14) * h;
                rect(a, b, k * 7 + 1, 1.8, '#fdffe0');
                if (j % 9 === 0) glow(a, b, 12 * k, '#ffefbfba');
            }
            c.restore();
        }
        for (let j = 0; j < 2; j++) {
            const px = (tall ? 598 : 1130) + j * 108 + t * 1.81;
            const py = (tall ? 936 : 192) + j * 49 + 14 * sin(t * 0.052 + j) - t * 0.37;
            const v = cos(j + t * 0.26) * 6 - 5;
            c.beginPath();
            c.moveTo(px - 20, py + v);
            c.quadraticCurveTo(px - 7, py + v - 1, px, py);
            c.quadraticCurveTo(px + 7, py + v - 2, px + 21, py + v + 1);
            c.quadraticCurveTo(px + 9, py + v + 2, px, py + 3);
            c.quadraticCurveTo(px - 11, py + v + 2, px - 20, py + v);
            c.fillStyle = '#fff6da';
            c.fill();
        }
    }
    if (index === 3) {
        twilight(t / 30);
        c.save();
        c.globalAlpha = 1 - smooth((n - 586) / 20);
        if (n < 606) {
            story(index, t);
            proofline(t);
        }
        c.restore();
        rect(0, 0, w, h, 'rgba(4,21,60,' + 0.56 * smooth((n - 586) / 32) + ')');
        if (n >= 604) closing(n - 604);
    } else {
        if (index === 1) c.globalAlpha = 1 - smooth((t - 87) / 19);
        story(index, t);
    }
    c.restore();
}

// Companion transcript for the silent viewer. It matches the on-screen story.
if (!proof && tall) {
    const cues = [
        ['00:00:00,000', '00:00:04,367'],
        ['00:00:04,367', '00:00:07,867'],
        ['00:00:10,100', '00:00:14,900'],
        ['00:00:14,900', '00:00:16,800'],
        ['00:00:16,800', '00:00:19,933'],
        ['00:00:20,400', '00:00:24,000'],
    ];
    const lines = copy.map(([time, , title, ...rest]) => time + '  ' + title + '\n' + rest.join(zh ? '' : ' '));
    lines.push(zh ? '生成请求  3 → 1\n模拟回放 · 原版与「只跟进待办」对比' : 'Generation requests  3 → 1\nSample replay · Original vs. Plans only');
    lines.push('Alma × EverOS\nRe:Alma · ' + (zh ? '海边的一天' : 'A day by the sea'));
    writeFileSync(join(out, 'ReAlma-Film-' + lang + '.srt'), cues.map(([a, b], i) => i + 1 + '\n' + a + ' --> ' + b + '\n' + lines[i] + '\n').join('\n'));
}
if (proof) {
    const picks = [0, 48, 116, 138, 165, 208, 236, 285, 332, 430, 491, 539, 588, 610, 653, 712];
    const width = tall ? 320 : 576;
    const height = Math.round((width * h) / w);
    const sheet = createCanvas(4 * (width + 5), 4 * (height + 5));
    const p = sheet.getContext('2d');
    p.fillStyle = '#606060';
    p.fillRect(0, 0, sheet.width, sheet.height);
    for (const [i, n] of picks.entries()) {
        await frame(n);
        if ([48, 208, 285, 539, 653].includes(n)) writeFileSync(join(out, lang + '-' + format + '-' + n + '.jpg'), canvas.toBuffer('image/jpeg', 96));
        p.drawImage(canvas, (i % 4) * (width + 5), Math.floor(i / 4) * (height + 5), width, height);
    }
    writeFileSync(join(out, lang + '-' + format + '.jpg'), sheet.toBuffer('image/jpeg', 95));
} else {
    const ffmpeg = spawn(
        'ffmpeg',
        [
            '-nostdin',
            '-hide_banner',
            '-v',
            'error',
            '-y',
            '-f',
            'rawvideo',
            '-pix_fmt',
            'rgba',
            '-video_size',
            w + 'x' + h,
            '-r',
            '30',
            '-i',
            'pipe:0',
            '-i',
            join(home, 'Tide.flac'),
            '-map',
            '0:v',
            '-map',
            '1:a',
            '-af',
            'volume=6.2dB',
            '-c:a',
            'aac',
            '-b:a',
            '224k',
            '-c:v',
            'libx264',
            '-pix_fmt',
            'yuv420p',
            '-threads',
            '4',
            '-preset',
            'fast',
            '-crf',
            '16',
            '-vf',
            'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
            '-colorspace',
            'bt709',
            '-color_trc',
            'bt709',
            '-color_primaries',
            'bt709',
            '-metadata',
            'title=Re:Alma · A day by the sea',
            '-movflags',
            '+faststart',
            '-t',
            '24',
            join(out, name + '.mp4'),
        ],
        { stdio: ['pipe', 'inherit', 'inherit'] }
    );
    const closed = once(ffmpeg, 'close');
    for (let n = 0; n < 720; n++) {
        await frame(n);
        if (tall && n === 60) writeFileSync(join(out, 'wall-' + lang + '.jpg'), canvas.toBuffer('image/jpeg', 96));
        const pixels = canvas.data();
        if (!ffmpeg.stdin.write(pixels)) await once(ffmpeg.stdin, 'drain');
    }
    ffmpeg.stdin.end();
    const [code] = await closed;
    if (code !== 0) throw Error('FFmpeg failed with exit ' + code);
    console.log(name + ' 720 frames');
}
