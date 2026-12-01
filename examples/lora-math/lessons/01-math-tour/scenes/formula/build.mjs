// Example 1 — formulas: LaTeX → MathJax SVG → Lottie glyph paths, revealed symbol by symbol, with chips behind tokens.
// openclass build lora-math 01-math-tour formula
import { doc, write, fonts, text, shapeLayer, styled, rect, fill, enter, pop, EASE, keys, val } from "openclass/kit";
import { K, texLayer, chipBehind, heading } from "openclass/math";

await fonts();
const FRAMES = 390;
const L = [...heading(1, "LoRA in three lines", "MathJax · SVG paths · Lottie")];

// line 1: the fine-tuned weights are the old ones plus a change
const l1 = texLayer({ name: "Line 1", at: [960, 250], size: 104, latex: String.raw`\class{Wp}{W'} = \class{W0}{W_0} + \class{dW}{\Delta W}`, reveal: 12, stagger: 7 });
L.push(chipBehind("W0 chip", l1.boxes.W0, K.W, [pop(48, { from: 0.7 })]), chipBehind("dW chip 1", l1.boxes.dW, K.deltaT, [pop(58, { from: 0.7 })]), l1.layer);

// line 2: the change is a product of two thin matrices
const l2 = texLayer({ name: "Line 2", at: [560, 470], size: 104, latex: String.raw`\class{dW}{\Delta W} = \class{B}{B}\;\class{A}{A}`, reveal: 90, stagger: 8 });
L.push(chipBehind("dW chip 2", l2.boxes.dW, K.deltaT, [pop(96, { from: 0.7 })]), chipBehind("B chip", l2.boxes.B, K.B, [pop(118, { from: 0.7 })], [6, 10]), chipBehind("A chip", l2.boxes.A, K.A, [pop(126, { from: 0.7 })], [6, 10]), l2.layer);

// the shapes: ΔW is d×k, B is d×r (tall, thin), A is r×k (short, wide)
const Y = 480, S = 230, R = 44;
const box = (name, cx, cy, w, h, color, t0) => shapeLayer({ name, at: [cx, cy], shapes: [styled(rect({ w, h, r: 8 }), fill(color))], motion: [pop(t0, { from: 0.5 })] });
const X = { dW: 1140, eq: 1310, B: 1400, A: 1580 };
L.push(box("dW block", X.dW, Y, S, S, K.deltaT, 150));
L.push(text({ name: "Block equals", str: "=", at: [X.eq, Y], size: 64, weight: 400, color: K.sub, motion: [pop(160)] }));
L.push(box("B block", X.B, Y, R, S, K.B, 170));
L.push(box("A block", X.A, Y - S / 2 + R / 2, S, R, K.A, 180));
const dim = (name, latex, at, t0) => texLayer({ name, latex, at, size: 46, color: K.label, reveal: t0, stagger: 0 }).layer;
L.push(dim("dW size", String.raw`d \times k`, [X.dW, Y + S / 2 + 40], 156), dim("B size", String.raw`d \times r`, [X.B, Y + S / 2 + 40], 176), dim("A size", String.raw`r \times k`, [X.A, Y - S / 2 + R + 40], 186));

// line 3: the forward pass, frozen part + scaled low-rank part
const l3 = texLayer({ name: "Line 3", at: [960, 830], size: 96, latex: String.raw`h = \class{W0}{W_0}\,x + \class{s}{\frac{\alpha}{r}}\,\class{B}{B}\;\class{A}{A}\,x`, reveal: 225, stagger: 6 });
L.push(chipBehind("W0 chip 3", l3.boxes.W0, K.W, [pop(240, { from: 0.7 })]), chipBehind("B chip 3", l3.boxes.B, K.B, [pop(262, { from: 0.7 })], [6, 10]), chipBehind("A chip 3", l3.boxes.A, K.A, [pop(266, { from: 0.7 })], [6, 10]), l3.layer);
L.push(text({ name: "Frozen note", str: "frozen", at: [(l3.boxes.W0[0] + l3.boxes.W0[2]) / 2, l3.boxes.W0[3] + 52], size: 30, weight: 600, color: K.Wd, motion: [enter(280, { dy: 8 })] }));
L.push(text({ name: "Trained note", str: "trained", at: [(l3.boxes.B[0] + l3.boxes.A[2]) / 2, l3.boxes.B[3] + 52], size: 30, weight: 600, color: K.delta, motion: [enter(290, { dy: 8 })] }));

write(doc({ name: "formula", frames: FRAMES, size: [1920, 1080], bg: K.paper, layers: L }), import.meta.url);
