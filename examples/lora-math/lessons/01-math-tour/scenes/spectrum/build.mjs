// Example 2 — a chart computed at build time: singular values of two 24×24 matrices (ml-matrix SVD),
// laid out with d3-scale, a d3-shape curve through the bar tops; bars and curve MORPH from one spectrum to the other.
// Illustrative numbers: a random matrix vs a rank-3 "update" plus a little noise (the shape real LoRA papers report).
// openclass build lora-math 01-math-tour spectrum
import { Matrix, SingularValueDecomposition } from "ml-matrix";
import { scaleBand, scaleLinear } from "d3-scale";
import { curveMonotoneX } from "d3-shape";
import { doc, write, fonts, text, shapeLayer, styled, rect, enter, pop, keys, drawOn, EASE } from "openclass/kit";
import { K, heading, curve, morph, sh, shape, fill, stroke, fillKeys } from "openclass/math";

await fonts();
const FRAMES = 420, N = 24, RANK = 3;

// ── the numbers (seeded, so every build gives the same picture)
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const G = (r, c) => Matrix.from1DArray(r, c, Array.from({ length: r * c }, gauss));
const sv = (M) => new SingularValueDecomposition(M, { computeLeftSingularVectors: false, computeRightSingularVectors: false }).diagonal;
const random = sv(G(N, N));
const update = sv(G(N, RANK).mmul(Matrix.diag([3, 2, 1.3])).mmul(G(RANK, N)).add(G(N, N).mul(0.35)));
const norm = (v) => v.map((x) => x / v[0]);
const S0 = norm(random), S1 = norm(update);
const energy = (v, r) => v.slice(0, r).reduce((a, x) => a + x * x, 0) / v.reduce((a, x) => a + x * x, 0);
const E1 = Math.round(100 * energy(update, RANK)), E0 = Math.round(100 * energy(random, RANK));

// ── the plot frame
const P = { x0: 250, x1: 1670, y0: 250, y1: 860 };
const x = scaleBand().domain(Array.from({ length: N }, (_, i) => i)).range([P.x0 + 20, P.x1]).padding(0.28);
const y = scaleLinear().domain([0, 1]).range([P.y1, P.y0 + 30]);
const L = [...heading(2, "Where a matrix keeps its energy", "ml-matrix SVD · d3-scale · d3-shape curve")];

// axes
L.push(shapeLayer({ name: "Axes", at: [0, 0], shapes: [styled([sh(shape([[P.x0, P.y0], [P.x0, P.y1], [P.x1 + 10, P.y1]]))], drawOn(4, 20, EASE.out), stroke(K.axis, 3))] }));
[0, 0.5, 1].forEach((v) => L.push(text({ name: `Y tick ${v}`, str: v.toFixed(1), at: [P.x0 - 22, y(v)], align: "right", size: 26, weight: 400, color: K.label, motion: [enter(14, { dy: 6 })] })));
[1, 6, 12, 18, 24].forEach((i) => L.push(text({ name: `X tick ${i}`, str: `${i}`, at: [x(i - 1) + x.bandwidth() / 2, P.y1 + 36], size: 26, weight: 400, color: K.label, motion: [enter(14, { dy: 6 })] })));
L.push(text({ name: "X label", str: "direction (largest first)", at: [(P.x0 + P.x1) / 2, P.y1 + 86], size: 30, weight: 600, color: K.sub, motion: [enter(18, { dy: 8 })] }));
L.push(text({ name: "Y label", str: "singular value", at: [P.x0 - 70, P.y0 - 14], align: "left", size: 30, weight: 600, color: K.sub, motion: [enter(18, { dy: 8 })] }));

// bars: grow in (random), then morph to the update's spectrum; the first RANK turn violet
const T = { grow: 24, curve: 70, swap: 170, mark: 245 };
const bw = x.bandwidth();
for (let i = 0; i < N; i++) {
  const g = T.grow + i * 2, h0 = P.y1 - y(S0[i]), h1 = P.y1 - y(S1[i]);
  const size = keys([[g, [bw, 0]], [g + 16, [bw, h0]], [T.swap, [bw, h0]], [T.swap + 30, [bw, h1]]], [EASE.out, EASE.linear, EASE.inOut]);
  const pos = keys([[g, [0, 0]], [g + 16, [0, -h0 / 2]], [T.swap, [0, -h0 / 2]], [T.swap + 30, [0, -h1 / 2]]], [EASE.out, EASE.linear, EASE.inOut]);
  const col = i < RANK ? fillKeys([[T.mark + i * 4, K.A], [T.mark + i * 4 + 10, K.delta]]) : fill(K.A);
  L.push(shapeLayer({ name: `Bar ${i + 1}`, at: [x(i) + bw / 2, P.y1], shapes: [styled(rect({ w: bw, h: 0, r: 4, size, pos }), col)] }));
}
// the curve through the bar tops, drawn on, then morphed with the bars
const tops = (S) => S.map((v, i) => [x(i) + bw / 2, y(v)]);
L.push(shapeLayer({ name: "Curve", at: [0, 0], shapes: [styled([morph([[T.swap, curve(tops(S0), curveMonotoneX)], [T.swap + 30, curve(tops(S1), curveMonotoneX)]])], drawOn(T.curve, 40, EASE.inOut), stroke(K.Ad, 4))] }));

// what each spectrum says
const note = (name, str, t0, t1, color = K.ink) => text({ name, str, at: [1100, 330], size: 44, weight: 600, color, maxWidth: 1000, motion: [enter(t0, { dy: 14 }), ...(t1 ? [(f) => ({ o: 1 - Math.min(1, Math.max(0, (f - t1) / 10)) })] : [])] });
L.push(note("Note random", `random matrix: top ${RANK} hold ${E0}%`, T.curve + 30, T.swap - 12));
L.push(note("Note update", `fine-tuning update: top ${RANK} hold ${E1}%`, T.swap + 34, null, K.delta));
L.push(text({ name: "Takeaway", str: `so a rank-${RANK} B·A can carry it`, at: [1100, 400], size: 36, weight: 400, color: K.sub, motion: [enter(T.mark + 30, { dy: 10 })] }));

write(doc({ name: "spectrum", frames: FRAMES, size: [1920, 1080], bg: K.paper, layers: L }), import.meta.url);
console.log(`energy in top ${RANK}: random ${E0}%, update ${E1}%`);
