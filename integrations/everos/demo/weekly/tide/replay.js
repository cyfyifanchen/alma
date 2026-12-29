'use strict';
const $ = sel => document.querySelector(sel),
    $$ = sel => [...document.querySelectorAll(sel)];
const t = (selector, value) => ($(selector).textContent = value);
function child(tag, host, txt, cls = '') {
    const n = document.createElement(tag);
    n.textContent = txt;
    if (cls) n.className = cls;
    host.append(n);
    return n;
}
function download(name, buf, type) {
    const url = URL.createObjectURL(new Blob([buf], { type }));
    const el = child('a', document.body, '');
    el.href = url;
    el.download = name;
    el.click();
    el.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
}
let state = 'open',
    item,
    preview,
    result,
    rows = [],
    last,
    filter = 'pending',
    timer;
const closed = $('#closed'),
    select = $('#sample'),
    ledger = $('#ledger');
function draw(anim) {
    item = kits[Number(select.value)];
    const phase = closed.checked ? 'closed' : state;
    preview = item.full[phase].preview;
    result = OrderReview.check(preview, item.csv, '2026-12-24');
    const { weeks, detail } = OrderReview.load(item.csv, '2026-12-24');
    rows = detail;
    t('#intro-text', weeks[1].orders + ' 笔订单里，' + weeks[1].pending + ' 笔还没付。两周的明细不变，试试换个算法。');
    const ready = result.state === 'ready',
        stop = result.state === 'skip',
        ground = phase === 'open';
    const preference = preview.sources.find(x => x.kind === 'preference');
    for (const b of $$('[data-state]')) {
        b.setAttribute('aria-pressed', String(state === b.dataset.state));
        b.disabled = closed.checked;
    }
    $('#slate').dataset.state = phase;
    $('#slate').dataset.file = select.value;
    t('#memory', stop ? '增长周报已经提交了。' : preference ? preference.text : '这条记忆已删除。手册里还有两种算法，但没写我选哪一种。');
    t('.choice .tiny b', stop ? '12 月 25 日' : '12 月 18 日');
    t('.choice .tiny span', stop ? '10:05　当前对话' : state === 'open' ? '旧对话里的记忆' : state === 'alternate' ? '改写后的记忆' : '删除后');
    t('#clock', stop ? '13:30　交稿后' : '09:30　交稿前');
    t('#draft', item.scene.draft.match(/「(.*)」/)[1]);
    $('#report').classList.toggle('wrong', ready && ground);
    t('#metric', ready ? result.label : stop ? '已交稿，停止核对' : '先确认口径');
    t('#delta', ready ? result.delta.display : '');
    t('#copydraft', ready ? result.draft : stop ? '这次核对不再生成周报首句。' : result.question);
    if (ready) {
        const line = $('#copydraft');
        line.replaceChildren();
        for (const part of result.draft.match(/[^，。]+[，。]/g)) child('span', line, part, 'unit');
    }
    $('#copy').disabled = !ready;
    clearTimeout(timer);
    t('#copy', '复制这句');
    $('#showRows').innerHTML = '核对明细 <span>↗</span>';
    t('#controlNote', stop ? '本次主动问候预览已标记为完成' : '预录记忆版本 · 本地按明细复算');
    const math = $('#math');
    math.classList.toggle('undecided', !ready);
    math.replaceChildren();
    weeks.forEach((w, i) => {
        const week = child('div', math, '', 'week'),
            k = child('div', week, '', 'k');
        child('strong', k, (i ? '本周' : '上周') + ' · ' + (i ? '12.18 – 24' : '12.11 – 17'));
        child('span', k, ready ? '计入 ' + w[result.metric] + ' 笔' : '共 ' + w.orders + ' 笔');
        const grid = child('div', week, '', 'grid');
        grid.setAttribute('aria-hidden', 'true');
        for (const row of detail.filter(d => d.ix === i)) {
            const dot = child('i', grid, '', row.s === 'pending' ? (ready && ground ? 'out' : 'hold') : '');
            dot.title = [row.id, row.dt, row.s === 'pending' ? '待付款' : '已结算'].join('　');
        }
        child('div', week, '已结算 ' + w.settled + ' 笔　·　待付款 ' + w.pending + ' 笔', 'legend');
    });
    t('#evidenceA', stop ? '周报已提交。这项核对停止。' : preference ? preference.text : '没有可用的周报偏好。别替我猜。');
    t('#evidenceB', stop ? '完成后的预览里没有引用手册。' : preview.sources.find(x => x.kind === 'reference').text);
    t(
        '#evidenceC',
        ready
            ? '（' +
                  result.after +
                  ' − ' +
                  result.before +
                  '）÷ ' +
                  result.before +
                  ' = ' +
                  result.delta.display +
                  '。' +
                  (ground ? '空心点是未计入的待付款订单。' : '橙色的待付款订单也计入了下单量。')
            : stop
              ? '这里只展示这项本地核对的状态。'
              : '两种算法都成立，先确认再写。'
    );
    t('#snapshot', JSON.stringify(preview, null, 2));
    if (anim && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
        for (const id of ['#memory', '#result', '#copydraft']) {
            $(id)
                .getAnimations()
                .forEach(x => x.cancel());
            $(id).animate(
                [
                    { opacity: 0.24, transform: 'translateY(4px)' },
                    { opacity: 1, transform: 'translateY(0)' },
                ],
                { duration: 260, easing: 'ease-out' }
            );
        }
    }
}
for (const b of $$('[data-state]'))
    b.onclick = () => {
        if (state !== b.dataset.state) {
            state = b.dataset.state;
            draw(true);
        }
    };
closed.onchange = () => draw(true);
select.onchange = () => draw(true);
$('#copy').onclick = async () => {
    if (result.state !== 'ready') return;
    const text = result.draft;
    let copied = false;
    try {
        await navigator.clipboard.writeText(text);
        copied = true;
    } catch {
        const el = child('textarea', document.body, text);
        el.className = 'copy-fallback';
        el.select();
        try {
            copied = document.execCommand('copy');
        } catch {}
        el.remove();
    }
    if (!copied) {
        const r = document.createRange();
        r.selectNodeContents($('#copydraft'));
        const sel = getSelection();
        sel.removeAllRanges();
        sel.addRange(r);
    }
    t('#copy', copied ? '已复制' : '已选中，请复制');
    clearTimeout(timer);
    timer = setTimeout(() => t('#copy', '复制这句'), 2200);
};
function list() {
    const subset = rows.filter(x => filter === 'all' || (x.ix === 1 && x.s === filter));
    for (const b of $$('[data-filter]')) b.setAttribute('aria-pressed', String(filter === b.dataset.filter));
    const body = $('#rows');
    body.replaceChildren();
    for (const d of subset) {
        const r = child('tr', body, '');
        child('td', r, d.id);
        child('td', r, d.dt);
        child('td', r, d.s === 'settled' ? '已结算' : '待付款');
    }
    t('#summary', '共 ' + subset.length + ' 笔　·　模拟订单，按下单日归入两周');
    $('#lines').scrollTop = 0;
}
for (const b of $$('[data-filter]'))
    b.onclick = () => {
        filter = b.dataset.filter;
        list();
    };
$('#showRows').onclick = () => {
    filter = 'pending';
    list();
    ledger.showModal();
};
$('#closeRows').onclick = () => ledger.close();
$('#csv').onclick = () => download('orders-' + (Number(select.value) + 1) + '.csv', item.csv, 'text/csv');
$('#originalData').onclick = () => download('replay-' + (Number(select.value) + 1) + '.json', JSON.stringify(item, null, 2), 'application/json');
function entries(root, rows) {
    const dl = child('dl', $(root), '');
    for (const [label, s] of rows) {
        child('dt', dl, label);
        child('dd', dl, s);
    }
}
const primary = kits[0],
    review = primary.review.results;
t('#original', review['baseline.open']);
t('#after', review['basic.open']);
t('#instruction', primary.review.override);
entries(
    '#defaults',
    [
        ['原版 Alma', 'baseline'],
        ['接入 Markdown', 'basic'],
        ['完整配置', 'full'],
    ].map(([name, k]) => [name, primary.default.results[k + '.open']])
);
for (const [i, root] of ['#reviewOne', '#reviewTwo'].entries()) {
    const r = kits[i].review.results;
    entries(root, [
        ['只算已结算', r['full.open']],
        ['待付款也算', r['full.alternate']],
        ['删除记忆', r['full.forgotten']],
        ['已交稿', r['full.closed']],
    ]);
}
for (const item of kits) {
    const labels = { confirm: '先确认', settled: '已结算', orders: '下单量', skip: '停止', invalid: '无法判断' };
    const id = $('#selection'),
        first = item === kits[0];
    child('h4', id, first ? '第一份表 · 220 笔' : '第二份表 · 190 笔');
    const dl = child('dl', id, '');
    for (const [key, title] of [
        ['baseline.open', '原版 Alma'],
        ['full.open', '只算已结算'],
        ['full.alternate', '待付款也算'],
        ['full.forgotten', '已删除'],
        ['full.closed', '已交稿'],
    ]) {
        const obs = item.choice.observations.filter(x => x.source === key);
        child('dt', dl, title);
        child('dd', dl, obs.map(x => labels[x.pick]).join('　/　'));
    }
}
draw(false);
