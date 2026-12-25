// Render a 4:5 companion to the recordings from the two independent test runs.
import { chromium } from 'playwright';
import QRCode from 'qrcode';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const output = process.argv[2];
assert(output, 'Provide an output directory');
fs.mkdirSync(output, { recursive: true });
const read = name => fs.readFileSync(new URL(name, import.meta.url), 'utf8');
const json = name => JSON.parse(read(name));
const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Shanghai',
    hour: '2-digit',
    minute: '2-digit',
});

async function dataFor(code) {
    const zh = code === 'zh';
    const words = json('./' + code + '.json');
    const run = json('../demo/check-ins/readout-' + code + '.json');
    const dir = '../../../desktop-native/internal/checkins/samples/' + (zh ? 'zh-' : '');
    const original = json(dir + 'baseline-dispatch.json');
    assert(words.before.endsWith(run.base.slice(0, 7)));
    assert(run.model.includes('Qwen3-4B'));
    if (zh) assert(!JSON.stringify(run.input).includes('需求文档'));
    const full = json(dir + 'full-dispatch.json');
    assert.deepEqual(
        original.map(r => r.at),
        full.map(r => r.at)
    );
    const times = full.map(r => clock.format(new Date(r.at)));
    const cancelled = clock.format(new Date(run.input.find(m => m.id === 'cancel').createdAt));
    assert.deepEqual(times, ['09:30', '13:30', '17:30']);
    assert(cancelled > times[0] && cancelled < times[1]);
    const link = 'https://cyfyifanchen.github.io/alma/' + (zh ? 'zh/' : '');
    const counts = [
        [original, 'default'],
        [full, 'default'],
        [full, 'plansOnly'],
    ].map(([rows, mode], i) => {
        const values = rows.map(r => r[mode].requests);
        return [words.rows[i], ...values, values.reduce((total, n) => total + n, 0)];
    });
    return {
        lang: zh ? 'zh-CN' : 'en',
        mark: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(read('./mark.svg')),
        qr: await QRCode.toDataURL(link, { scale: 4, margin: 4, color: { dark: '#103e34' } }),
        text: {
            section: zh ? '主动问候   /   EP 02' : 'Check-ins   /   EP 02',
            intro: zh ? '同一句“早”，' : '“Morning.” ',
            result: zh ? '两种回答。' : 'Two outcomes.',
            lead: times[0] + (zh ? '  ·  同样的十天模拟对话，同一个本地模型 Qwen3-4B。' : '  ·  Same ten days of sample chats. Same local Qwen3-4B.'),
            original: words.before,
            before: zh ? '只读到新对话，原记录没提过需求文档' : 'Only the new chat in this snapshot',
            first: run.outputs.baseline.open,
            fork: words.after,
            after: zh ? '还找到了改期、报表偏好和手册' : 'New time, report format and handbook',
            cancel: zh ? cancelled + ' 取消复盘，之后还会问模型吗？' : 'I cancelled the review at ' + cancelled + '. What ran next?',
            scope: zh ? '计数来自单独的调度回放，仅代表这组样例。' : 'Counts from a separate scheduler replay of this example.',
            link: (zh ? '扫码体验   ·   ' : 'Try it   ·   ') + link.slice(8),
        },
        answer: run.outputs.full.open,
        highlight: zh ? '上午11点' : '11 AM',
        headings: [zh ? '生成请求数' : 'Model requests', ...times, words.total],
        counts,
    };
}

const browser = await chromium.launch({ headless: true, channel: 'chrome' });
try {
    for (const code of ['en', 'zh']) {
        const data = await dataFor(code);
        const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, offline: true });
        await page.setContent(read('./comparison.html'));
        const stats = await page.evaluate(async data => {
            const get = id => document.getElementById(id);
            document.documentElement.lang = data.lang;
            for (const [id, value] of Object.entries(data.text)) get(id).textContent = value;
            const start = data.answer.indexOf(data.highlight);
            if (start < 0) throw new Error('Missing rescheduled time');
            const time = document.createElement('strong');
            time.textContent = data.highlight;
            get('second').append(data.answer.slice(0, start), time, data.answer.slice(start + data.highlight.length));
            for (const [i, cells] of [data.headings, ...data.counts].entries()) {
                const row = document.querySelector(i ? 'tbody' : 'thead').insertRow();
                cells.forEach((value, j) => {
                    const cell = document.createElement(i && j ? 'td' : 'th');
                    cell.textContent = value;
                    row.append(cell);
                });
            }
            for (const id of ['mark', 'qr']) {
                get(id).src = data[id];
                await get(id).decode();
            }
            await document.fonts.ready;
            const blocks = Array.from(document.querySelector('main').children, el => el.getBoundingClientRect());
            return {
                width: document.body.scrollWidth,
                height: document.body.scrollHeight,
                gap: Math.min(...blocks.slice(1).map((r, i) => r.top - blocks[i].bottom)),
                quotes: [get('first').textContent, get('second').textContent],
            };
        }, data);
        assert.deepEqual(stats.quotes, [data.text.first, data.answer]);
        assert.deepEqual([stats.width, stats.height], [1080, 1350]);
        assert(stats.gap >= 16, 'Comparison needs more vertical space. Minimum gap ' + stats.gap);
        await page.screenshot({ path: path.join(output, 'compare-' + code + '.png') });
        await page.close();
    }
} finally {
    await browser.close();
}
