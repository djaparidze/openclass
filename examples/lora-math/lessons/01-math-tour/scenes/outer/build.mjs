// Example 5 — a heatmap: ΔW = B·A (8×1 times 1×8) filled row by row, each cell coloured by its value with a
// d3-scale-chromatic diverging palette; then the parameter count. Values are seeded, illustrative.
// openclass build lora-math 01-math-tour outer
import { interpolatePiYG } from "d3-scale-chromatic";
import { doc, write, fonts, text, shapeLayer, styled, rect, enter, pop, hex, ease, EASE } from "openclass/kit";
import { K, heading, texLayer, fill, stroke } from "openclass/math";

await fonts();
const FRAMES = 390, N = 8;
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const vals = () => Array.from({ length: N }, () => Math.round((rnd() * 2 - 1) * 10) / 10);
const b = vals(), a = vals();
const toHex = (c) => "#" + c.match(/\d+/g).slice(0, 3).map((n) => (+n).toString(16).padStart(2, "0")).join("");
const col = (v) => hex(toHex(interpolatePiYG(0.5 + 0.42 * Math.max(-1, Math.min(1, v))))); // keep away from the darkest ends
const num = (v) => (v < 0 ? `−${Math.abs(v).toFixed(1)}` : v.toFixed(1));

const C = 66, P = 74, GX = 560, GY = 330; // cell, pitch, matrix top-left
const cx = (j) => GX + j * P + C / 2, cy = (i) => GY + i * P + C / 2;
const BX = GX - 110, AY = GY - 110;
const T = { b: 14, a: 34, rows: 72, row: 16 };
const L = [...heading(5, "A rank-1 matrix is one column times one row", "d3-scale-chromatic · computed cells")];
const cell = (name, c, v, t0, label) => [
  shapeLayer({ name: `${name} cell`, at: c, shapes: [styled(rect({ w: C, h: C, r: 10 }), fill(col(v)))], motion: [pop(t0, { from: 0.4 })] }),
  ...(label ? [text({ name: `${name} value`, str: num(v), at: c, size: 24, weight: 600, color: K.ink, motion: [pop(t0, { from: 0.4 })] })] : []),
];

// the row band walks down as each row is filled: row i of ΔW = b_i × the whole row a
const bandW = GX + N * P - (BX - C / 2) + 12;
L.push(shapeLayer({
  name: "Row band", at: [BX - C / 2 - 6 + bandW / 2, cy(0)], shapes: [styled(rect({ w: bandW, h: P + 4, r: 14 }), stroke(K.delta, 4))],
  motion: [(f) => ({ o: f < T.rows - 4 ? 0 : f > T.rows + N * T.row + 4 ? 0 : 1, y: P * Math.min(N - 1, Math.max(0, Math.floor((f - T.rows) / T.row))) })],
}));
b.forEach((v, i) => L.push(...cell(`B ${i + 1}`, [BX, cy(i)], v, T.b + i * 2, true)));
a.forEach((v, j) => L.push(...cell(`A ${j + 1}`, [cx(j), AY], v, T.a + j * 2, true)));
for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) L.push(...cell(`dW ${i + 1},${j + 1}`, [cx(j), cy(i)], b[i] * a[j], T.rows + i * T.row + j * 1.5, false));

// names, sized
const lab = (name, latex, at, t0) => texLayer({ name, latex, at, size: 50, reveal: t0, stagger: 0 }).layer;
L.push(lab("B name", String.raw`B`, [BX - 80, GY + (N * P) / 2], T.b - 4));
L.push(lab("A name", String.raw`A`, [GX + (N * P) / 2, AY - 72], T.a - 4));
L.push(lab("dW name", String.raw`\Delta W = B\,A`, [GX + (N * P) / 2, GY + N * P + 56], T.rows + N * T.row));

// the count
const RX = 1500, done = T.rows + N * T.row + 14;
L.push(text({ name: "Count all", str: "8 × 8 = 64 cells", at: [RX, 420], size: 44, weight: 600, color: K.ink, motion: [enter(done, { dy: 12 })] }));
L.push(text({ name: "Count trained", str: "8 + 8 = 16 trained", at: [RX, 500], size: 44, weight: 600, color: K.delta, motion: [enter(done + 18, { dy: 12 })] }));
L.push(text({ name: "Scale label", str: "a real layer, r = 8", at: [RX, 640], size: 32, weight: 400, color: K.label, motion: [enter(done + 46, { dy: 10 })] }));
L.push(texLayer({ name: "Scale", at: [RX, 720], size: 54, latex: String.raw`16.8\,\mathrm{M} \;\to\; 65.5\,\mathrm{k}`, reveal: done + 52, stagger: 3 }).layer);
L.push(text({ name: "Scale note", str: "4096 × 4096 vs 8 × (4096 + 4096)", at: [RX, 800], size: 26, weight: 400, color: K.label, motion: [enter(done + 64, { dy: 8 })] }));

write(doc({ name: "outer", frames: FRAMES, size: [1920, 1080], bg: K.paper, layers: L }), import.meta.url);
