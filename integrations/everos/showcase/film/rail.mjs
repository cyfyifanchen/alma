// A small electric local crosses the bay. All distances are in metres, with the
// longitudinal axis along the rails, followed by height and distance inboard.
// The painted bay is a still. The deck, trucks, carriages and wires share a lens.
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = process.argv[2];
if (!dir) throw Error('node rail.mjs frame-directory [--proof]');
mkdirSync(dir, { recursive: true });
const art = await loadImage(fileURLToPath(new URL('bay.webp', import.meta.url)));
const W = 1920,
    H = 1080,
    TAU = 2 * Math.PI;
const sheet = () => createCanvas(W, H);
const bg = sheet(),
    fg = sheet(),
    frame = sheet();
let g;
function begin(surface) {
    g = surface.getContext('2d');
    g.lineJoin = g.lineCap = 'round';
}
const { sin, cos, max } = Math;
const mod = (x, n) => ((x % n) + n) % n;
const noise = x => mod(sin(x * 45.45 + 2.16) * 27276.771, 1);
const yaw = 0.744,
    C = cos(yaw),
    S = sin(yaw);
function project([x, h, z]) {
    x = max(x, -15);
    const k = 1650 / (21 + x * S + z * C);
    return [960 + (x * C - z * S) * k, 693 + (1.17 - h) * k, k];
}
function shape(points, fill, edge, width = 1) {
    g.beginPath();
    for (let i = 0; i < points.length; i++) {
        const [x, y] = points[i];
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
    }
    if (fill) {
        g.closePath();
        g.fillStyle = fill;
        g.fill();
    }
    if (edge) {
        g.strokeStyle = edge;
        g.lineWidth = width;
        g.stroke();
    }
}
const face = (points, ...args) => shape(points.map(project), ...args);
function bar(a, b, color, d = 0.02) {
    const A = project(a),
        B = project(b);
    shape([A, B], null, color, max(0.52, ((A[2] + B[2]) * d) / 2));
}
function panel(x, h, z, w, b, color, stroke = null, weight = 1) {
    face(
        [
            [x, h, z],
            [x + w, h, z],
            [x + w, h + b, z],
            [x, h + b, z],
        ],
        color,
        stroke,
        weight
    );
}
function disc(x, y, w, h, c) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, w, h, 0, 0, TAU);
    g.fill();
}
function haze(x, y, r, col) {
    const light = g.createRadialGradient(x, y, 0, x, y, r);
    light.addColorStop(0, col);
    light.addColorStop(1, col.slice(0, 7) + '00');
    disc(x, y, r, r, light);
}
function edge(x1, x2, z, h, d, c) {
    panel(x1, h, z, x2 - x1, d, c);
}
function round(x, y, w, h, r) {
    const v = [];
    for (const [u, k, a] of [
        [x + w - r, y + r, -1],
        [x + w - r, y + h - r, 0],
        [x + r, y + h - r, 1],
        [x + r, y + r, 2],
    ]) {
        for (let i = 0; i <= 4; i++) v.push([u + r * cos(((a + i / 4) * TAU) / 4), k + r * sin(((a + i / 4) * TAU) / 4)]);
    }
    return v;
}
const side = (x, h, z, w, b, r, c, e, d) =>
    face(
        round(x, h, w, b, r).map(([u, y]) => [u, y, z]),
        c,
        e,
        d
    );
const front = (x, h, z, w, b, r, c, e, d) =>
    face(
        round(z, h, w, b, r).map(([u, y]) => [x, y, u]),
        c,
        e,
        d
    );
function deck() {
    begin(bg);

    // Concrete piers, overhanging caps, through-girder shadows and bracing.
    for (let x = 48; x >= -13; x -= 14) {
        for (const [z, w, h, a, c, l] of [
            [-1.16, 1.5, -9, 7.9, '#6e8caa', '#b8c9c7'],
            [-1.33, 1.63, -1.72, 0.66, '#4b678b', '#7590a5'],
            [-1.99, 2.06, -1.27, 0.52, '#9caeb0', '#ebdfc2'],
        ]) {
            panel(x, h, z, w, a, c);
            face(
                [
                    [x, h, z],
                    [x, h, 1.2],
                    [x, h + a, 1.2],
                    [x, h + a, z],
                ],
                l,
                '#49657e',
                0.9
            );
            bar([x, h + a - 0.16, z], [x + w, h + a - 0.16, z], '#132e5466', 0.13);
            if (h === -9) {
                for (let i = 0; i < 58; i++) {
                    const n = 42 * x + 7 * i;
                    const r = x + noise(n) * w;
                    const q = h + a - noise(n + 23) * 3.3;
                    bar([r, q, z], [r, q - 0.02 - noise(44 + n) * 0.26, z], '#13456b23', 0.02 + 0.064 * noise(n + 76));
                }
                for (let i = 2; i < 5.1; i += 0.82) bar([x, -i, z], [x + w, -i, z], '#1f45662d', 0.011);
            }
            for (let i = 0.28; i < 2.3; i += 0.68) bar([x, h + a - 0.24, z + i], [x, h, z + i], '#14365624', 0.025);
        }
    }
    edge(-14, 54, 1.75, -1.18, 0.9, '#345778');
    for (let x = 52; x >= -14; x -= 0.57) {
        bar([x, -0.22, 2.25], [x, -0.22, -2.32], '#1f3549', 0.18);
        bar([x, -0.18, 2.25], [x, -0.18, -2.32], '#756659', 0.09);
    }
    edge(-14, 54, -1.88, -1.16, 0.91, '#346381');
    for (let x = 51; x >= -14; x -= 1.58) {
        const z = -1.91;
        panel(x, -1.14, z, 1.58, 0.78, '#477f9c');
        panel(x, -0.61, z, 1.58, 0.29, '#10355a8c');
        for (let j = 0; j < 12; j++) {
            const a = noise(x + j),
                b = noise(2 * x + j);
            panel(x + a * 1.49, -1.1, z, 0.015 + b * 0.05, 0.12 + 0.53 * noise(x + 12 * j), j % 2 ? '#f4bc6b26' : '#15265724');
        }
        bar([x, -1.14, z], [x, -0.31, z], '#20435b', 0.13);
        bar([x, -1.1, z - 0.02], [x, -0.31, z - 0.02], '#7197a2', 0.065);
        for (let k = 0; k < 4; k++) bar([x, -1 + k * 0.18, z - 0.04], [x + 0.02, -1 + k * 0.18, z - 0.04], '#142b41', 0.033);
        face(
            [
                [x, -1.07, z],
                [x, -0.28, z],
                [x, -0.27, -2.48],
            ],
            '#314d60'
        );
        bar([x, -1.07, z], [x, -0.27, -2.48], '#a0a89c', 0.054);
    }
    edge(-14, 54, -1.94, -1.16, 0.08, '#193955');
    edge(-14, 54, -1.95, -1.1, 0.025, '#92a9ae');
    edge(-14, 54, -2.52, -0.35, 0.124, '#433f48');
    edge(-14, 54, -2.53, -0.31, 0.055, '#927451');
    edge(-14, 54, -2.5, -0.25, 0.028, '#fce1ac');
    for (const z of [-0.65, 0.65]) {
        edge(-14, 55, z, -0.16, 0.16, '#493743');
        edge(-14, 55, z, -0.065, 0.04, '#9f724e');
        edge(-14, 55, z, -0.023, 0.023, '#ffe2a7');
    }
    // Overhead catenary. The contact shoe stays on the lower wire at 4.89 m.
    for (let x = 56; x >= -32; x -= 22) {
        const z = 2.01;
        for (const a of [-0.17, 0.17]) {
            bar([x + a, -0.5, z], [x + a, 6.7, z], '#34415a', 0.079);
            bar([x + a, -0.5, z - 0.032], [x + a, 6.7, z - 0.032], '#aabcd1', 0.039);
        }
        for (let h = 0.1; h < 6.4; h += 0.48) {
            bar([x - 0.17, h, z], [x + 0.17, h + 0.43, z], '#495973', 0.026);
            bar([x + 0.17, h + 0.43, z], [x - 0.17, h + 0.48, z], '#5f6f7e', 0.03);
        }
        bar([x, 5.96, z], [x, 5.96, -0.54], '#3d536c', 0.058);
        bar([x, 5.98, z], [x, 5.98, -0.54], '#efe5d2', 0.016);
        bar([x, 4.71, z], [x, 5.96, -0.08], '#4a5772', 0.053);
        bar([x, 6.51, z], [x, 5.96, -0.48], '#4a5772', 0.022);
        bar([x, 5.74, 0], [x, 6.01, 0], '#213145', 0.059);
        for (let j = 0; j < 5; j++) bar([x - 0.044, 5.74 + j * 0.046, 0], [x + 0.044, 5.74 + j * 0.046, 0], '#697386', 0.037);
        bar([x, 4.89, 0], [x, 5.47, -0.5], '#3b465a', 0.022);

        const wire = t => 5.76 - 0.55 * 4 * t * (1 - t);
        for (let i = 0; i < 28; i++) {
            const k = x + (22 * i) / 28;
            bar([k, wire(i / 28), 0], [k + 22 / 28, wire((i + 1) / 28), 0], '#374c68', 0.018);
            if (i % 4 === 0) bar([k, wire(i / 28), 0], [k, 4.89, 0], '#445871', 0.012);
        }
    }
    bar([-14, 4.89, 0], [58, 4.89, 0], '#26314b', 0.019);
    begin(fg);
    // Outer walkway and chipped enamel guard rails pass in front of the train.
    const z = -2.42;
    for (let x = 50; x >= -14; x -= 1.93) {
        bar([x, -0.23, z], [x, 0.61, z], '#313f50', 0.052);
        bar([x, -0.22, z - 0.014], [x, 0.62, z - 0.014], '#c0c6bf', 0.032);
        bar([x, -0.22, z - 0.014], [x, -0.12, z - 0.014], '#765638', 0.06);
        bar([x, 0.51, z - 0.02], [x, 0.61, z - 0.02], '#fcf7d8', 0.028);
    }
    for (const h of [0.13, 0.57]) {
        edge(-14, 52, z, h, 0.048, '#394452');
        edge(-14, 52, z - 0.02, h + 0.019, 0.024, '#e0dbbf');
        edge(-14, 52, z - 0.02, h + 0.04, 0.012, '#fff4cd');
    }
}
deck();

// Axles, suspension, brake shoes and equipment cabinets.
function truck(p, theta) {
    for (const i of [-1, 1]) {
        const x = p + i * 0.91;
        function wheel(r, y, z, c) {
            side(x - r, y - r, z, r * 2, r * 2, r, c);
        }
        wheel(0.402, 0.403, -0.79, '#20283a');
        wheel(0.354, 0.403, -0.87, '#637386');
        wheel(0.314, 0.403, -0.88, '#303647');
        for (let j = 0; j < 6; j++) {
            const a = theta + (j * TAU) / 6;
            bar([x, 0.403, -0.89], [x + 0.29 * cos(a), 0.403 + 0.29 * sin(a), -0.89], '#444954', 0.041);
        }
        wheel(0.16, 0.403, -0.92, '#876d5c');
        wheel(0.125, 0.403, -0.94, '#161d2e');
        for (const d of [-0.19, 0.19]) {
            for (let j = 0; j < 6; j++)
                bar([x + d - 0.067, 0.46 + j * 0.051, -1.08], [x + d + 0.067, 0.46 + j * 0.051, -1.08], j % 2 ? '#142133' : '#615a56', 0.041);
        }
    }
    side(p - 1.34, 0.54, -1.1, 2.68, 0.21, 0.05, '#222638', '#131e30');
    for (const j of [-0.65, 0, 0.65]) {
        panel(p + j - 0.24, 0.41, -1.112, 0.48, 0.59, '#1a2438');
        for (let f = 0; f < 5; f++) panel(p + j - 0.18, 0.56 + f * 0.05, -1.12, 0.36, 0.018, '#5f5b56');
    }
    side(p - 1.4, 0.38, -1.15, 2.8, 0.2, 0.08, '#182339', '#121924');
    bar([p - 1.3, 0.56, -1.17], [p + 1.3, 0.56, -1.17], '#5b6266', 0.027);
    for (const j of [-0.88, -0.44, 0.44, 0.88]) {
        panel(p + j - 0.12, 0.32, -1.17, 0.24, 0.32, '#323d51', '#101c2e');
        bar([p + j - 0.12, 0.61, -1.19], [p + j + 0.12, 0.61, -1.19], '#999684', 0.03);
        side(p + j - 0.07, 0.37, -1.19, 0.14, 0.14, 0.07, '#131c2f');
    }
}
function collector(p, lift) {
    const y = 4.04 + lift;
    for (const i of [-1, 1]) {
        bar([p + i * 0.52, 3.89 + lift, 0], [p + i * 0.52, y, 0], '#2f3750', 0.1);
        bar([p - 0.82, y, 0], [p + 0.82, y, 0], '#323d53', 0.06);
        for (const z of [0, 0.3]) {
            const corner = [p + i * 0.82, 4.42 + lift * 0.5, z];
            bar([p, y, z], corner, '#283a4e', 0.03);
            bar(corner, [p, 4.833, z], '#263652', 0.03);
            bar([p + i * 0.32, 4.837, z], [p, 4.84, z], '#192f47', 0.055);
            bar([p + i * 0.21, 4.86, -0.57], [p + i * 0.21, 4.86, 0.75], '#273141', 0.029);
            bar([p + i * 0.21, 4.868, -0.56], [p + i * 0.21, 4.868, 0.75], '#cecbbb', 0.011);
        }
    }
    bar([p - 0.45, 4.6, 0], [p + 0.45, 4.6, 0], '#202940', 0.018);
}
function glass(x, z, b, w, seed) {
    const h = 1.067;
    side(x - 0.035, b - 0.044, z, w + 0.07, h + 0.092, 0.085, '#f88f63', '#9b3c34', 0.66);
    side(x, b, z - 0.016, w, h, 0.079, '#192137');
    side(x + 0.028, b + 0.04, z - 0.027, w - 0.058, h - 0.074, 0.059, '#416780');
    const plane = z - 0.037;
    panel(x + 0.04, b + 0.08, plane, w - 0.08, h * 0.56, '#1e3d53');
    panel(x + 0.04, b + 0.06, plane, w - 0.08, 0.205, '#142a3d');
    panel(x + 0.07, b + 0.22, plane, w - 0.14, 0.03, '#827559');
    panel(x + 0.055, b + 0.81, plane, w - 0.11, 0.16, '#30506f');
    if (w > 0.66) {
        const seat = x + 0.22 + (w - 0.5) * noise(seed);
        if (noise(seed + 1) < 0.78) {
            side(seat - 0.11, b + 0.26, plane, 0.23, 0.26, 0.11, '#233344');
            side(seat - 0.18, b + 0.09, plane, 0.36, 0.22, 0.075, '#233347');
        }
        for (const r of [0.22, w - 0.23]) {
            bar([x + r, b + 0.85, plane], [x + r, b + 0.68, plane], '#ecc99599', 0.012);
            side(x + r - 0.05, b + 0.57, plane, 0.1, 0.1, 0.05, null, '#e3d6b894', 1.1);
        }
        panel(x + w * 0.5 - 0.016, b + 0.035, plane, 0.033, h - 0.07, '#181f30');
        panel(x + w * 0.5 - 0.005, b + 0.04, plane, 0.011, h - 0.09, '#7e8582');
    }
    // Broken blue streaks of reflected light.
    face(
        [
            [x + 0.05, b + 0.48, plane],
            [x + w * 0.46, b + 0.72, plane],
            [x + w - 0.03, b + 0.83, plane],
            [x + w - 0.03, b + 0.66, plane],
            [x + w * 0.32, b + 0.55, plane],
            [x + 0.05, b + 0.39, plane],
        ],
        '#8bcef139'
    );
    const a = x + w * 0.21;
    face(
        [
            [a, b + 0.09, plane],
            [a + 0.17 * w, b + 0.08, plane],
            [a + 0.63 * w, b + 1, plane],
            [a + 0.52 * w, b + 1, plane],
        ],
        '#9be5f826'
    );
    bar([x + 0.075, b + 0.013, z - 0.05], [x + w - 0.075, b + 0.013, z - 0.05], '#adaba3', 0.022);
}
function carriage(p, lead, t) {
    if (p > 42 || p + 15.8 < -12.7) return;
    const z = -1.385,
        len = 15.8;
    const lift = 0.008 * sin(p * 1.3) + 0.003 * sin(p * 3.8);
    const base = 1.014 + lift,
        high = 3.61 + lift;
    const y = base;
    panel(p, 0.74, 0.93, len, 0.45, '#112035');
    panel(p, 0.83, z + 0.14, len, 0.31, '#142234');
    panel(p + 0.04, 0.54, 0.72, len - 0.08, 0.45, '#192337');
    panel(p + 0.24, 0.65, -0.91, len - 0.48, 0.28, '#222b3e');
    bar([p + 0.08, 0.208, -0.04], [p + len - 0.04, 0.208, -0.04], '#212934', 0.07);
    for (const a of [p + 0.26, p + 15.14]) {
        panel(a, 0.38, -0.72, 0.47, 0.6, '#1e2d40');
        bar([a + 0.2, 0.67, -1], [a + 0.65, 0.65, -1], '#827568', 0.044);
    }
    truck(p + 2.38, t);
    truck(p + len - 2.38, t);
    for (let j = 0; j < 7; j++) {
        const x = p + 4 + j * 1.1;
        side(x, 0.29, z + 0.34, 1.04, 0.62, 0.04, j % 2 ? '#283950' : '#434755', '#142238');
        panel(x, 0.72, z + 0.31, 1.03, 0.17, '#151e2cab');
        for (let k = 0; k < 5; k++) panel(x + 0.16 + k * 0.135, 0.4, z + 0.28, 0.055, 0.28, '#202639');
        bar([x, 0.31, z + 0.25], [x + 1, 0.31, z + 0.25], '#808681', 0.017);
    }
    // Curved steel roof. The long facets pick up cool sky and warm horizon.
    for (let k = 0; k < 14; k++) {
        function roof(x, j) {
            return [x, high + 0.31 * sin((j * TAU) / 28), -z * cos((j * TAU) / 28)];
        }
        const tone = [
            '#889caa',
            '#a3b8c4',
            '#c5d4d4',
            '#bcccd0',
            '#bbd0db',
            '#d7e3e1',
            '#e7e4db',
            '#cddbe0',
            '#c6d4d6',
            '#aec2ca',
            '#93aaba',
            '#8595a4',
            '#697b8d',
            '#444c60',
        ][k];
        face([roof(p, k), roof(p + len, k), roof(p + len, k + 1), roof(p, k + 1)], tone, tone, 0.9);
    }
    for (let i = 0; i < 5; i++) {
        const x = p + 1.18 + i * 2.91;
        if (i === (lead ? 3 : 1)) continue;
        panel(x, high + 0.203, -0.86, 1.69, 0.275, '#8295a8', '#394d64', 1.25);
        face(
            [
                [x, high + 0.203, -0.86],
                [x, high + 0.478, -0.86],
                [x, high + 0.478, 0.86],
                [x, high + 0.203, 0.86],
            ],
            '#d5ddd9',
            '#516078'
        );
        bar([x, high + 0.477, -0.86], [x + 1.69, high + 0.477, -0.86], '#f5ead7', 0.025);
        for (let k = 0; k < 8; k++) panel(x + 0.34 + 0.152 * k, high + 0.29, -0.9, 0.06, 0.11, '#3c5063');
    }
    collector(p + (lead ? 10.81 : 4.9), lift);
    panel(p, y, z, len, high - y, '#cc382c', '#632635', 1.3);
    panel(p, y + 0.88, z, len, 1.53, '#e34a32');
    panel(p, y + 0.69, z, len, 0.333, '#ffe3a5');
    panel(p, y, z, len, 0.19, '#a8342f');
    panel(p, y + 0.16, z, len, 0.033, '#ef5d3b');
    bar([p, high, z], [p + len, high, z], '#40293b', 0.064);
    bar([p, high + 0.055, z - 0.015], [p + len, high + 0.055, z - 0.015], '#afb5b2', 0.031);
    // An end cab, paired sliding doors and six bays of double windows.
    for (const j of [0.24, 12.96]) {
        const x = p + j;
        for (let k = 0; k < 2; k++) {
            const a = x + 0.762 * k;
            side(a, y + 0.08, z, 0.734, 2.275, 0.042, '#bd332a', '#692838', 1.3);
            panel(a, y + 0.695, z, 0.73, 0.33, '#edc592');
            glass(a + 0.085, z, y + 1.11, 0.56, j + k);
            panel(a + 0.04, y + 0.068, z, 0.658, 0.04, '#e98159');
            panel(a + 0.043, y + 0.298, z, 0.64, 0.03, '#ab2b2e');
            bar([a + 0.18, y + 0.6, z], [a + 0.45, y + 0.6, z], '#762b29', 0.026);
        }
        bar([x, y + 0.015, z - 0.05], [x + 1.51, y + 0.015, z - 0.05], '#8e968d', 0.08);
        bar([x, y + 2.407, z - 0.05], [x + 1.51, y + 2.407, z - 0.05], '#d69661', 0.033);
    }
    for (let j = 0; j < 6; j++) glass(p + 2.018 + j * 1.81, z, y + 1.105, 1.695, j + (lead ? 0 : 20));
    glass(p + 14.8, z, y + 1.105, 0.742, 17);
    for (const x of [p + 0.05, p + 1.892, p + 7.38, p + 12.82, p + 14.62, p + 15.71]) {
        bar([x, y + 0.02, z], [x, high - 0.06, z], '#813323b3', 0.014);
    }
    for (const i of [0, 1, 2, 3]) panel(p + 2.84 + i * 0.105, y + 0.413, z, 0.07, 0.102, '#ffdda6');
    for (let j = 0; j < 3; j++)
        face(
            [
                [p + 4.1 + j * 0.64, y + 0.2, z],
                [p + 4.6 + j * 0.64, y + 0.2, z],
                [p + 6.4 + j * 0.64, high, z],
                [p + 5.8 + j * 0.64, high, z],
            ],
            '#ffce8b14'
        );
    if (lead && p > -13) cab(p, base, high, z);
}

function cab(p, y, high, z) {
    const x = p - 0.06;
    const q = (h, w) => [x, y + h, w];
    front(x, y, z, 2.77, 2.61, 0.132, '#fc5932', '#612c35', 1.38);
    const shell = [
        [x, high - 0.1, z],
        [x, high - 0.1, -z],
    ];
    for (let i = 0; i <= 14; i++) shell.push([x, high + 0.31 * sin((i * TAU) / 28), -z * cos((i * TAU) / 28)]);
    face(shell, '#eaede5', '#495669', 1);
    front(x, y - 0.038, z, 2.77, 0.226, 0.068, '#df3822');
    front(x, y + 0.67, z, 2.77, 0.36, 0.01, '#ffe9b1');
    bar(q(0.042, z), q(0.042, -z), '#652b2d', 0.047);
    bar(q(2.515, z + 0.08), q(2.515, -z - 0.08), '#ffa25f', 0.053);
    front(x, y + 0.011, -0.476, 0.952, 2.46, 0.1, '#b6342b', '#55242a', 1.35);
    front(x, y + 0.076, -0.4, 0.8, 2.31, 0.074, '#f6522d', '#732931', 1.18);
    front(x, y + 0.67, -0.395, 0.79, 0.36, 0.012, '#ffe9af');
    front(x, y + 0.123, -0.276, 0.552, 0.12, 0.014, '#7b3430');
    for (const i of [-1, 0, 1]) {
        const k = i * 0.903,
            w = i ? 0.72 : 0.602;
        front(x, y + 1.072, k - w / 2, w, 1.2, 0.076, '#182535', '#ffbb7f', 1.33);
        front(x, y + 1.13, k - w / 2 + 0.04, w - 0.08, 1.088, 0.057, '#2e5373');
        const s = k - w / 2 + 0.043,
            e = k + w / 2 - 0.043;
        face([q(1.15, s), q(1.55, s), q(1.68, k), q(1.545, e), q(1.15, e)], '#12344e');
        face([q(1.49, s), q(1.93, s), q(2.146, k - 0.043), q(2.146, e), q(2.04, e)], '#77b4d549');
        face([q(1.3, s), q(1.62, s), q(2.17, k), q(2.17, k + 0.115)], '#b6eeff38');
        if (i) {
            bar(q(0.977, k - 0.09), q(1.68, k + 0.108), '#17253b', 0.026);
            bar(q(1.36, k + 0.092), q(2.017, k + 0.179), '#111e29', 0.024);
            bar(q(2.35, k - 0.124), q(2.35, k + 0.124), '#872e29', 0.054);
            bar(q(2.368, k - 0.116), q(2.368, k + 0.108), '#e2c09a', 0.022);
            for (const [r, c] of [
                [0.135, '#7d332c'],
                [0.095, '#ffe7ad'],
                [0.057, '#f99355'],
            ])
                front(x, y + 0.439 - r, k - r, r * 2, r * 2, r, c);
            bar(q(0.206, k - 0.186), q(0.206, k + 0.218), '#e48a5e', 0.033);
        }
    }
    for (const [r, c] of [
        [0.277, '#562e2f'],
        [0.242, '#a04c34'],
        [0.201, '#462e37'],
        [0.178, '#f7af4d'],
        [0.126, '#fffedc'],
    ])
        front(x - 0.081, y + 2.755 - r, -r, r * 2, r * 2, r, c);
    front(x, y - 0.272, -1.3, 2.6, 0.28, 0.06, '#3e4353', '#132237');
    front(x - 0.027, y - 0.344, -0.606, 1.212, 0.276, 0.048, '#172133');
    for (const i of [-1, 1]) {
        bar(q(-0.116, i * 0.78), q(-0.51, i * 0.49), '#222634', 0.066);
        bar(q(-0.51, i * 0.49), q(-0.4, i * 0.34), '#242b37', 0.061);
        bar(q(-0.308, i * 0.93), q(-0.07, i * 0.94), '#181b2a', 0.125);
        bar(q(-0.16, i * 1.176), q(-0.16, i * 0.987), '#beaa83', 0.034);
    }
    bar([x, y - 0.16, 0], [x - 0.34, y - 0.16, 0], '#222338', 0.178);
    bar([x - 0.33, y - 0.16, -0.13], [x - 0.33, y - 0.16, 0.117], '#836a5b', 0.088);
    const [u, v, k] = project([x - 0.081, y + 2.755, 0]);
    haze(u, v, k * 0.66, '#ffc264ae');
    haze(u, v, k * 0.244, '#fff8ceee');
    bar([x - 0.09, y + 2.75, -0.385], [x - 0.09, y + 2.75, 0.352], '#fffabe84', 0.017);
}

function light(t) {
    // Bright wavelets, each with its own cycle and direction.
    for (let i = 0; i < 940; i++) {
        const q = noise(i * 3 + 2);
        const phase = TAU * (t * (2 + Math.floor(noise(i - 60) * 8)) + noise(i + 132));
        if (cos(phase) < 0.36) continue;
        const a = noise(i * 5) * W + q * 6 * sin(phase);
        const b = 698 + q * q * 386 + 1.1 * q * cos(phase);
        const r = (0.53 + q * q * 2.6) * noise(i + 362);
        g.globalAlpha = cos(phase) ** 8;
        disc(a, b, r * 1.84, 0.5 + r * 0.38, '#fffedc');
        if (r > 1.8 && i % 6 === 0) {
            haze(a, b, 8 * r, '#f7fff4ca');
            disc(a, b, 0.66, 3 * r, '#ffffff');
        }
    }
    g.globalAlpha = 1;
    // A flock glides over the far shore. All three leave the shot before the loop.
    for (let i = 0; i < 3; i++) {
        const x = -300 + 2600 * t - 72 * i;
        const y = 292 + sin(t * TAU * 1.38) * 25 + cos(i * 3.74) * 20 + 17 * i - 110 * t;
        const size = 10 + i * 2;
        const beat = sin(TAU * (7 * t) + 0.57 * i);
        const wing = beat * (0.35 + 0.46 * cos(3 * t * TAU)) - 0.23;
        for (const s of [-1, 1]) {
            shape(
                [
                    [x, y],
                    [x + size * 0.46 * s, y - size * 0.23 + wing * size * 0.41],
                    [x + size * s, y + wing * size],
                    [x + size * 0.46 * s, y - size * 0.075 + wing * size * 0.41],
                    [x, y + size * 0.16],
                ],
                '#fffbe7',
                '#1f588459',
                0.61
            );
        }
    }
}
for (let i = 0; i < 240; i++) {
    if (process.argv[3] === '--proof' && ![0, 68, 90, 105, 114, 122, 132, 143, 158, 189, 220, 239].includes(i)) continue;
    begin(frame);
    g.drawImage(art, 0, 0, W, H);
    const t = i / 240,
        p = 48 - 99 * t;
    light(t);
    g.drawImage(bg, 0, 0);
    // Dynamic cast shadow on the deck, just below the wheels.
    if (p < 42 && p + 32 > -12.5) {
        const a = max(-14, p + 1),
            b = p + 32.1;
        face(
            [
                [a, -0.004, -1.77],
                [b, -0.004, -1.77],
                [b, -0.004, 1.3],
                [a, -0.004, 1.3],
            ],
            '#071f37bf'
        );
        bar([a, 0.015, -0.65], [b, 0.015, -0.65], '#645c55', 0.04);
    }
    if (p + 16.1 > -11 && p + 16.1 < 41) {
        panel(p + 15.55, 1.12, -0.961, 1.18, 2.17, '#20263a');
        for (let f = 0; f < 6; f++) panel(p + 15.69 + 0.132 * f, 1.19, -0.97, 0.04, 2.04, '#545964');
        bar([p + 15.42, 0.81, 0], [p + 16.86, 0.81, 0], '#212235', 0.17);
    }
    carriage(p + 16.35, false, -p / 0.402);
    carriage(p, true, -p / 0.402);
    g.drawImage(fg, 0, 0);
    // A small amount of reflected sky softens the far carriage.
    const air = g.createLinearGradient(1150, 0, W, 0);
    air.addColorStop(0, '#8acdf400');
    air.addColorStop(1, '#93dbff2c');
    g.fillStyle = air;
    g.fillRect(0, 0, W, H);
    writeFileSync(join(dir, String(i).padStart(3, '0') + '.jpg'), frame.toBuffer('image/jpeg', 97));
}
