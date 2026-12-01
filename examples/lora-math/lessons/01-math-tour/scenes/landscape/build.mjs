// Example 4 — a loss landscape: d3-contour level sets filled with a d3-scale-chromatic palette, a quiver of −∇L arrows,
// then two descents computed at build time: full fine-tuning (any direction) vs a LoRA-like one (only along one direction).
// Illustrative function, not a real model's loss.
// openclass build lora-math 01-math-tour landscape
import { contours } from "d3-contour";
import { scaleSequential } from "d3-scale";
import { interpolateBuPu } from "d3-scale-chromatic";
import { curveCatmullRom } from "d3-shape";
import { doc, write, fonts, text, shapeLayer, styled, rect, ellipse, enter, pop, drawOn, ease, EASE, hex, val } from "openclass/kit";
import { K, heading, sh, shape, arrow, curve, stroke, fill, dashed } from "openclass/math";

await fonts();
const FRAMES = 450;
const D = { x0: -3, x1: 3, y0: -2, y1: 2 }, PX = 225, TOP = 160, LEFT = 960 - 3 * PX;
const scr = ([x, y]) => [LEFT + (x - D.x0) * PX, TOP + (D.y1 - y) * PX];

// the loss: a tilted, narrow valley with its minimum at M
const M = [0.7, -0.35], TH = Math.PI / 6;
const loss = ([x, y]) => {
  const dx = x - M[0], dy = y - M[1], u = Math.cos(TH) * dx + Math.sin(TH) * dy, v = -Math.sin(TH) * dx + Math.cos(TH) * dy;
  return 0.5 * (0.35 * u * u + 3.2 * v * v);
};
const grad = (p, h = 1e-4) => [(loss([p[0] + h, p[1]]) - loss([p[0] - h, p[1]])) / (2 * h), (loss([p[0], p[1] + h]) - loss([p[0], p[1] - h])) / (2 * h)];

// ── filled level sets (d3-contour on −L, so each contour is "inside this level"); outer = light, inner = darker
const NX = 180, NY = 120, values = new Array(NX * NY);
for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) values[i + j * NX] = -loss([D.x0 + ((i + 0.5) / NX) * 6, D.y1 - ((j + 0.5) / NY) * 4]);
const levels = [40, 9, 6, 4.5, 3.2, 2.2, 1.4, 0.8, 0.4, 0.15, 0.04].map((v) => -v);
const color = scaleSequential(interpolateBuPu).domain([0, levels.length - 1]);
const toScr = ([gx, gy]) => [LEFT + (gx / NX) * 6 * PX, TOP + (gy / NY) * 4 * PX];
const L = [];
contours().size([NX, NY]).thresholds(levels)(values).forEach((c, k) => {
  const rings = c.coordinates.flatMap((poly) => poly.map((ring) => shape(ring.slice(0, -1).map(toScr), true)));
  const rgb = hex(color(k * 0.55 + 0.4).replace(/rgb\((\d+), (\d+), (\d+)\)/, (_, r, g, b) => "#" + [r, g, b].map((n) => (+n).toString(16).padStart(2, "0")).join("")));
  L.push(shapeLayer({ name: `Level ${k + 1}`, at: [0, 0], motion: [enter(8 + k * 6, { dy: 0, dur: 14 })], shapes: [styled(rings.map(sh), stroke(K.card, 2, { opacity: 70 }), { ...fill(rgb), r: 2 })] }));
});

// ── the quiver: −∇L on a lattice, length ∝ |∇L| (capped)
const Q = [];
for (let j = 0; j < 9; j++) for (let i = 0; i < 14; i++) {
  const p = [D.x0 + (i + 0.5) * (6 / 14), D.y0 + (j + 0.5) * (4 / 9)], g = grad(p), m = Math.hypot(...g);
  if (m < 0.08) continue;
  const len = Math.min(54, 16 + 22 * m), s = scr(p), dir = [-g[0] / m, g[1] / m]; // screen y is down
  const t0 = 70 + Math.round(Math.hypot(p[0] - M[0], p[1] - M[1]) * 8);
  Q.push(shapeLayer({ name: `Arrow ${i + 1},${j + 1}`, at: [0, 0], motion: [enter(t0, { dy: 0, dur: 10 })], shapes: arrow([s[0] - dir[0] * len / 2, s[1] - dir[1] * len / 2], [s[0] + dir[0] * len / 2, s[1] + dir[1] * len / 2], { head: 10 }).map((a) => styled([sh(a)], stroke(K.sub, 2.5, { opacity: 55 }))) }));
}
L.push(...Q);

// ── two descents from the same start
const S = [-2.3, 1.2];
const full = [S];
for (let k = 0; k < 60; k++) { const p = full.at(-1), g = grad(p); full.push([p[0] - 0.28 * g[0], p[1] - 0.28 * g[1]]); }
const dirTo = Math.atan2(M[1] - S[1], M[0] - S[0]) + 0.2; // the allowed direction misses the minimum a little
const u = [Math.cos(dirTo), Math.sin(dirTo)];
const lora = [S];
for (let k = 0; k < 60; k++) { const p = lora.at(-1), g = grad(p), d = g[0] * u[0] + g[1] * u[1]; lora.push([p[0] - 0.3 * d * u[0], p[1] - 0.3 * d * u[1]]); }
const walker = (name, pts, color, t0, t1) => {
  const sp = pts.map(scr);
  const trail = shapeLayer({ name: `${name} trail`, at: [0, 0], shapes: [styled([sh(curve(sp, curveCatmullRom))], drawOn(t0, t1 - t0, EASE.out), stroke(color, 5))] });
  const at = (f) => { const q = ease(EASE.out, (f - t0) / (t1 - t0)) * (sp.length - 1), k = Math.min(sp.length - 2, Math.floor(q)), r = q - k; return [sp[k][0] + (sp[k + 1][0] - sp[k][0]) * r, sp[k][1] + (sp[k + 1][1] - sp[k][1]) * r]; };
  const dot = shapeLayer({ name: `${name} dot`, at: sp[0], shapes: [styled(ellipse({ d: 26 }), stroke(K.card, 4), fill(color))], motion: [pop(t0 - 12), (f) => { const p = at(f); return { x: p[0] - sp[0][0], y: p[1] - sp[0][1] }; }] });
  return [trail, dot];
};
const T = { full: [150, 235], line: 262, lora: [290, 370] };
L.push(shapeLayer({ name: "Allowed line", at: [0, 0], shapes: [styled([sh(shape([scr([S[0] - 0.6 * u[0], S[1] - 0.6 * u[1]]), scr([S[0] + 4.4 * u[0], S[1] + 4.4 * u[1]])]))], drawOn(T.line, 22, EASE.inOut), dashed(K.delta, 4, 14, 10))] }));
L.push(...walker("Full", full, K.ink, ...T.full), ...walker("LoRA", lora, K.delta, ...T.lora));
L.push(shapeLayer({ name: "Minimum", at: scr(M), shapes: [styled(ellipse({ d: 18 }), fill(K.good))], motion: [pop(60)] }));

// legend card
const lg = [1490, 960];
L.push(shapeLayer({ name: "Legend card", at: lg, shapes: [styled(rect({ w: 620, h: 130, r: 20 }), fill(K.card))], shadow: true, motion: [enter(T.full[0] - 10, { dy: 16 })] }));
const row = (name, str, y, color, t0) => [
  shapeLayer({ name: `${name} swatch`, at: [lg[0] - 272, y], shapes: [styled(ellipse({ d: 22 }), fill(color))], motion: [pop(t0)] }),
  text({ name: `${name} legend`, str, at: [lg[0] - 246, y], align: "left", size: 32, weight: 600, color: K.ink, motion: [enter(t0, { dy: 8 })] }),
];
L.push(...row("Full", "full fine-tuning: any direction", lg[1] - 28, K.ink, T.full[0] - 6), ...row("LoRA", "LoRA: only the allowed direction", lg[1] + 28, K.delta, T.line));

L.push(shapeLayer({ name: "Heading band", at: [960, 80], shapes: [styled(rect({ w: 1920, h: 160 }), fill(K.paper))] }));
L.push(...heading(4, "Two ways downhill", "d3-contour · d3-scale-chromatic · gradients in JS"));

write(doc({ name: "landscape", frames: FRAMES, size: [1920, 1080], bg: K.paper, layers: L }), import.meta.url);
const end = lora.at(-1);
console.log(`loss at start ${loss(S).toFixed(2)}, full ${loss(full.at(-1)).toFixed(3)}, lora ${loss(end).toFixed(3)}`);
