// Example 3 — a linear map, 3Blue1Brown style: the plane's grid is transformed by a matrix at build time and every
// line MORPHS (path keyframes) from identity → W0 → W0 + b·aᵀ. The rank-1 update moves every point along b only.
// Pure JS (no library): 2-vertex paths per grid line, keyed per phase.
// openclass build lora-math 01-math-tour grid
import { doc, write, fonts, text, shapeLayer, styled, rect, enter, pop, keys, val, drawOn, ease, EASE } from "openclass/kit";
import { K, heading, morph, sh, shape, arrow, fill, stroke, dashed, texLayer } from "openclass/math";

await fonts();
const FRAMES = 450;
const O = [960, 590], U = 96; // origin on screen, px per unit
const I = [[1, 0], [0, 1]];
const W0 = [[1.1, 0.35], [-0.25, 0.95]];
const b = [0.6, 0.5], a = [0.55, -0.45]; // ΔW = b aᵀ (rank 1)
const W1 = W0.map((row, i) => row.map((v, j) => v + b[i] * a[j]));
const T = { w0: [45, 95], hold: 215, w1: [250, 330] };
const KEYS = [[0, I], [T.w0[0], I], [T.w0[1], W0], [T.w1[0], W0], [T.w1[1], W1]];

const apply = (M, [x, y]) => [M[0][0] * x + M[0][1] * y, M[1][0] * x + M[1][1] * y];
const scr = ([x, y]) => [O[0] + U * x, O[1] - U * y];
const at = (M, p) => scr(apply(M, p));
const morphLine = (p, q) => morph(KEYS.map(([t, M]) => [t, shape([at(M, p), at(M, q)])]));
const L = [];

// the original grid stays as a faint ghost; the live grid moves on top of it
const R = 22;
const lines = [];
for (let k = -R; k <= R; k++) { lines.push([[k, -R], [k, R], k], [[-R, k], [R, k], k]); }
L.push(shapeLayer({ name: "Ghost grid", at: [0, 0], shapes: [styled(lines.filter(([, , k]) => k !== 0).map(([p, q]) => sh(shape([scr(p), scr(q)]))), stroke(K.grid, 1.5, { opacity: 60 }))] }));
L.push(shapeLayer({ name: "Grid", at: [0, 0], shapes: [styled(lines.filter(([, , k]) => k !== 0).map(([p, q]) => morphLine(p, q)), stroke(K.Ad, 2, { opacity: 45 }))] }));
L.push(shapeLayer({ name: "Axes", at: [0, 0], shapes: [styled([morphLine([-R, 0], [R, 0]), morphLine([0, -R], [0, R])], stroke(K.ink, 3, { opacity: 70 }))] }));

// basis vectors î (peach) and ĵ (blue), morphing with the grid
const basis = (name, e, color) => shapeLayer({
  name, at: [0, 0], motion: [pop(14, { from: 0.4 })],
  shapes: [0, 1].map((part) => styled([morph(KEYS.map(([t, M]) => [t, arrow(scr([0, 0]), at(M, e), { head: 22 })[part]]))], stroke(color, 7))),
});
L.push(basis("i hat", [1, 0], K.Bd), basis("j hat", [0, 1], K.good));

// b: the only direction the update can push
const bDir = shapeLayer({ name: "b direction", at: [0, 0], shapes: [styled([sh(shape([scr([-9 * b[0], -9 * b[1]]), scr([9 * b[0], 9 * b[1]])]))], drawOn(T.hold - 40, 24, EASE.inOut), dashed(K.delta, 4, 16, 12))] });
L.push(bDir);
L.push(text({ name: "b label", str: "b", at: scr([5.2 * b[0] + 0.35, 5.2 * b[1] - 0.2]), size: 48, weight: 800, color: K.delta, motion: [pop(T.hold - 22)] }));

// sample points on a ring ride along with the plane; during the update each leaves a trail — every trail is parallel to b
for (let k = 0; k < 10; k++) {
  const ang = (2 * Math.PI * k) / 10, p = [2.6 * Math.cos(ang), 2.6 * Math.sin(ang)];
  const p0 = at(W0, p), p1 = at(W1, p);
  const ride = (f) => {
    const u = ease(EASE.inOut, (f - T.w1[0]) / (T.w1[1] - T.w1[0]));
    return { x: (p1[0] - p0[0]) * u, y: (p1[1] - p0[1]) * u };
  };
  const dot = { c: true, v: [[p0[0], p0[1] - 8], [p0[0] + 8, p0[1]], [p0[0], p0[1] + 8], [p0[0] - 8, p0[1]]], i: [[-4.4, 0], [0, -4.4], [4.4, 0], [0, 4.4]], o: [[4.4, 0], [0, 4.4], [-4.4, 0], [0, -4.4]] };
  if (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 14)
    L.push(shapeLayer({ name: `Trail ${k + 1}`, at: [0, 0], shapes: arrow(p0, p1, { head: 14 }).map((s, part) => styled([sh(s)], part ? drawOn(T.w1[1] - 6, 8, EASE.out) : drawOn(T.w1[0], T.w1[1] - T.w1[0], EASE.inOut), stroke(K.delta, 4))) }));
  L.push(shapeLayer({ name: `Ring point ${k + 1}`, at: [0, 0], motion: [pop(T.hold - 10 + k * 2, { from: 0.3 }), ride], shapes: [styled([sh(dot)], fill(K.ink))] }));
}

// a paper band under the heading, and a formula card that changes with the phase
L.push(shapeLayer({ name: "Heading band", at: [960, 80], shapes: [styled(rect({ w: 1920, h: 160 }), fill(K.paper, 94))] }));
L.push(...heading(3, "A rank-1 update moves the plane along one line", "pure JS · path morphs"));
L.push(shapeLayer({ name: "Formula card", at: [360, 960], shapes: [styled(rect({ w: 580, h: 120, r: 20 }), fill(K.card))], shadow: true, motion: [enter(T.w0[0], { dy: 20 })] }));
const f1 = texLayer({ name: "Formula W0", at: [360, 960], size: 58, latex: String.raw`x \mapsto W_0\,x`, reveal: T.w0[0] + 4, stagger: 0, hide: {} });
const f2 = texLayer({ name: "Formula W1", at: [360, 960], size: 58, latex: String.raw`x \mapsto (W_0 + b\,a^{\top})\,x`, reveal: T.w1[0] + 6, stagger: 0 });
f1.layer._motion.push((f) => ({ o: 1 - Math.min(1, Math.max(0, (f - T.w1[0]) / 8)) }));
L.push(f1.layer, f2.layer);

write(doc({ name: "grid", frames: FRAMES, size: [1920, 1080], bg: K.paper, layers: L }), import.meta.url);
