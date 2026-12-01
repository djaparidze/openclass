// Math helpers for Lottie scenes: everything is computed at build time and written as plain Lottie shapes.
//   svg path data → Lottie vertices (M L H V Q T C S Z, abs/rel), affine transforms, animated path morphs,
//   d3-shape curves, LaTeX → MathJax SVG → Lottie glyph paths (one group per token), arrows.
import { mathjax } from "mathjax-full/js/mathjax.js";
import { TeX } from "mathjax-full/js/input/tex.js";
import { SVG } from "mathjax-full/js/output/svg.js";
import { liteAdaptor } from "mathjax-full/js/adaptors/liteAdaptor.js";
import { RegisterHTMLHandler } from "mathjax-full/js/handlers/html.js";
import { AllPackages } from "mathjax-full/js/input/tex/AllPackages.js";
import { line } from "d3-shape";
import { hex, keys, val, styled, fill, stroke, shapeLayer, EASE } from "./lottie-kit.mjs";

// Default palette (the LoRA examples' colour language): amber W · peach B · blue A · violet ΔW · green result.
export const K = {
  paper: hex("#F4F3EF"), card: hex("#FFFFFF"), ink: hex("#18181A"), sub: hex("#3F3F46"), label: hex("#55555C"),
  grid: hex("#D9D7D0"), axis: hex("#8A8A90"),
  W: hex("#F7E3A1"), Wd: hex("#B8860B"), B: hex("#F8D2BC"), Bd: hex("#C8613A"), A: hex("#CFE0F7"), Ad: hex("#3B5BAB"),
  delta: hex("#6D4BD8"), deltaT: hex("#E9E2FB"), good: hex("#1F7A4A"), goodT: hex("#D3EEDC"),
};
export const css = { paper: "#F4F3EF", ink: "#18181A", W: "#F7E3A1", B: "#F8D2BC", A: "#CFE0F7", delta: "#6D4BD8", good: "#1F7A4A" };

/* ── raw Lottie shapes ({c, v, i, o}) ── */
export const shape = (pts, closed = false) => ({ c: closed, v: pts.map((p) => [...p]), i: pts.map(() => [0, 0]), o: pts.map(() => [0, 0]) });
/** A static path item from a raw shape. */
export const sh = (s) => ({ ty: "sh", nm: "path", ks: val(s) });
/** An animated path: [[frame, rawShape], …] (same vertex count in every key). Lottie interpolates vertex by vertex. */
export function morph(list, curve = EASE.inOut) {
  if (list.length === 1) return sh(list[0][1]);
  return {
    ty: "sh", nm: "morph",
    ks: { a: 1, k: list.map(([t, s], i) => (i < list.length - 1 ? { t, s: [s], o: { x: [curve[0]], y: [curve[1]] }, i: { x: [curve[2]], y: [curve[3]] } } : { t, s: [s] })) },
  };
}
/** Affine m = [a, b, c, d, e, f] (x' = a x + c y + e, y' = b x + d y + f), applied to vertices and (linearly) to tangents. */
export function transform(s, [a, b, c, d, e, f]) {
  const P = ([x, y]) => [a * x + c * y + e, b * x + d * y + f], L = ([x, y]) => [a * x + c * y, b * x + d * y];
  return { c: s.c, v: s.v.map(P), i: s.i.map(L), o: s.o.map(L) };
}
const mul = ([a1, b1, c1, d1, e1, f1], [a2, b2, c2, d2, e2, f2]) => [
  a1 * a2 + c1 * b2, b1 * a2 + d1 * b2, a1 * c2 + c1 * d2, b1 * c2 + d1 * d2, a1 * e2 + c1 * f2 + e1, b1 * e2 + d1 * f2 + f1,
];

/** SVG path data → raw shapes (absolute coordinates). Handles M L H V Q T C S Z, absolute and relative. */
export function parseSvg(d) {
  const toks = d.match(/[MLHVQTCSZmlhvqtcsz]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? [];
  const out = [];
  let cur = null, x = 0, y = 0, k = 0, cmd = "", lastQ = null, lastC = null;
  const n = () => Number(toks[k++]);
  const push = (v) => cur.v.push(v) && cur.i.push([0, 0]) && cur.o.push([0, 0]);
  const cubic = (c1, c2, p) => {
    const j = cur.v.length - 1;
    cur.o[j] = [c1[0] - cur.v[j][0], c1[1] - cur.v[j][1]];
    cur.v.push(p); cur.i.push([c2[0] - p[0], c2[1] - p[1]]); cur.o.push([0, 0]);
  };
  const quad = (q, p) => cubic([x + (2 / 3) * (q[0] - x), y + (2 / 3) * (q[1] - y)], [p[0] + (2 / 3) * (q[0] - p[0]), p[1] + (2 / 3) * (q[1] - p[1])], p);
  while (k < toks.length) {
    if (/[a-zA-Z]/.test(toks[k])) cmd = toks[k++];
    const rel = cmd === cmd.toLowerCase(), ox = rel ? x : 0, oy = rel ? y : 0, C = cmd.toUpperCase();
    let q = null, c2 = null;
    if (C === "M") { x = ox + n(); y = oy + n(); cur = { c: false, v: [[x, y]], i: [[0, 0]], o: [[0, 0]] }; out.push(cur); cmd = rel ? "l" : "L"; }
    else if (C === "L") { x = ox + n(); y = oy + n(); push([x, y]); }
    else if (C === "H") { x = ox + n(); push([x, y]); }
    else if (C === "V") { y = oy + n(); push([x, y]); }
    else if (C === "Q") { q = [ox + n(), oy + n()]; const p = [ox + n(), oy + n()]; quad(q, p); [x, y] = p; }
    else if (C === "T") { q = lastQ ? [2 * x - lastQ[0], 2 * y - lastQ[1]] : [x, y]; const p = [ox + n(), oy + n()]; quad(q, p); [x, y] = p; }
    else if (C === "C") { const c1 = [ox + n(), oy + n()]; c2 = [ox + n(), oy + n()]; const p = [ox + n(), oy + n()]; cubic(c1, c2, p); [x, y] = p; }
    else if (C === "S") { const c1 = lastC ? [2 * x - lastC[0], 2 * y - lastC[1]] : [x, y]; c2 = [ox + n(), oy + n()]; const p = [ox + n(), oy + n()]; cubic(c1, c2, p); [x, y] = p; }
    else if (C === "Z") {
      const j = cur.v.length - 1;
      if (j > 0 && Math.hypot(cur.v[j][0] - cur.v[0][0], cur.v[j][1] - cur.v[0][1]) < 0.01) { cur.i[0] = cur.i[j]; cur.v.pop(); cur.i.pop(); cur.o.pop(); }
      cur.c = true; [x, y] = cur.v[0];
    } else throw new Error(`parseSvg: unsupported command ${cmd}`);
    lastQ = q; lastC = c2;
  }
  return out;
}

/** A smooth curve through points (d3-shape, e.g. curveMonotoneX / curveCatmullRom / curveBasis) as one raw shape. */
export function curve(points, curveFactory) {
  const gen = line();
  if (curveFactory) gen.curve(curveFactory);
  return parseSvg(gen(points))[0];
}

/** Arrow from a to b as two raw shapes [shaft, head] (open strokes). */
export function arrow(a, b, { head = 18, spread = 0.5 } = {}) {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), h = Math.min(head, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.6);
  const wing = (s) => [b[0] - h * Math.cos(ang + s * spread), b[1] - h * Math.sin(ang + s * spread)];
  return [shape([a, b]), shape([wing(1), b, wing(-1)])];
}

/* ── LaTeX → glyph paths ── */
const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);
const mjDoc = mathjax.document("", { InputJax: new TeX({ packages: AllPackages }), OutputJax: new SVG({ fontCache: "none" }) });

function parseTransform(t = "") {
  let m = [1, 0, 0, 1, 0, 0];
  for (const [, fn, args] of t.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const a = args.split(/[\s,]+/).filter(Boolean).map(Number);
    if (fn === "translate") m = mul(m, [1, 0, 0, 1, a[0], a[1] ?? 0]);
    else if (fn === "scale") m = mul(m, [a[0], 0, 0, a[1] ?? a[0], 0, 0]);
    else if (fn === "matrix") m = mul(m, a);
  }
  return m;
}

/**
 * LaTeX → { tokens: [{ name, shapes, box }], w, h }, in px around (0,0) = the formula's centre, y down.
 * Tokens: every \class{name}{…} group if the formula uses them, else the top-level pieces (h, =, W_0, …).
 */
export function tex(latex, { size = 72 } = {}) {
  const node = mjDoc.convert(latex, { display: true });
  const svg = adaptor.firstChild(node);
  const [vx, vy, vw, vh] = adaptor.getAttribute(svg, "viewBox").split(/\s+/).map(Number);
  const k = size / 1000; // MathJax units are 1/1000 em
  const root = [k, 0, 0, k, -(vx + vw / 2) * k, -(vy + vh / 2) * k];
  const kids = (el) => adaptor.childNodes(el).filter((c) => adaptor.kind(c) !== "#text");
  const attr = (el, a) => adaptor.getAttribute(el, a);
  const hasClass = adaptor.outerHTML(svg).includes('class="');
  const tokens = [];
  const collect = (el, m, into) => {
    const tag = adaptor.kind(el), mm = mul(m, parseTransform(attr(el, "transform")));
    if (tag === "path") into.push(...parseSvg(attr(el, "d")).map((s) => transform(s, mm)));
    else if (tag === "rect") {
      const x = +attr(el, "x"), y = +attr(el, "y"), w = +attr(el, "width"), h = +attr(el, "height");
      into.push(transform(shape([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true), mm));
    }
    for (const c of kids(el)) {
      const cls = hasClass && attr(c, "class")?.trim();
      if (cls && !cls.startsWith("mjx")) { const t = { name: cls, shapes: [] }; tokens.push(t); collect(c, mm, t.shapes); }
      else collect(c, mm, into);
    }
  };
  const top = kids(svg)[0], math = kids(top)[0];
  const m0 = mul(root, parseTransform(attr(top, "transform")));
  // every top-level piece is a token; a \class{name}{…} group anywhere becomes its own token
  kids(math).forEach((c, i) => {
    const cls = hasClass && attr(c, "class")?.trim(), mm = mul(m0, parseTransform(attr(c, "transform")));
    const t = { name: cls && !cls.startsWith("mjx") ? cls : `${i}`, shapes: [] };
    tokens.push(t);
    if (cls && !cls.startsWith("mjx")) { for (const g of kids(c)) collect(g, mm, t.shapes); }
    else collect(c, m0, t.shapes);
  });
  for (let i = tokens.length - 1; i >= 0; i--) if (!tokens[i].shapes.length) tokens.splice(i, 1);
  for (const t of tokens) {
    const xs = t.shapes.flatMap((s) => s.v.map((p) => p[0])), ys = t.shapes.flatMap((s) => s.v.map((p) => p[1]));
    t.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }
  tokens.sort((a, b) => a.box[0] - b.box[0]); // reading order
  return { tokens, w: vw * k, h: vh * k };
}

/**
 * A formula layer: each token fades and rises in at its frame (`reveal`: one frame per token, or a start frame
 * + `stagger`). Returns the layer plus each token's box in screen coordinates (for highlights and arrows).
 */
export function texLayer({ name, latex, at, size = 72, color = K.ink, reveal = 0, stagger = 4, rise = 18, motion = [], hide = {} }) {
  const f = tex(latex, { size });
  const when = (i) => (Array.isArray(reveal) ? reveal[i] : reveal + i * stagger);
  const groups = f.tokens.map((t, i) => {
    const t0 = when(i), out = hide[t.name];
    const o = out !== undefined ? keys([[t0, 0], [t0 + 10, 100], [out, 100], [out + 10, 0]]) : keys([[t0, 0], [t0 + 10, 100]]);
    return {
      ty: "gr", nm: `token ${t.name}`,
      it: [...t.shapes.map(sh), fill(color), { ty: "tr", p: keys([[t0, [0, rise]], [t0 + 12, [0, 0]]]), a: val([0, 0]), s: val([100, 100]), r: val(0), o, sk: val(0), sa: val(0) }],
    };
  });
  const layer = shapeLayer({ name, at, shapes: groups, motion });
  const boxes = Object.fromEntries(f.tokens.map((t) => [t.name, [t.box[0] + at[0], t.box[1] + at[1], t.box[2] + at[0], t.box[3] + at[1]]]));
  return { layer, boxes, w: f.w, h: f.h, tokens: f.tokens.map((t) => t.name) };
}

/** Plain stroked/filled shape layer from raw shapes. */
export const draw = (name, shapes, styles, motion = [], at = [0, 0]) => shapeLayer({ name, at, shapes: [styled(shapes.map(sh), ...styles)], motion });
export { fill, stroke };

/* ── scene furniture ── */
import { text, ellipse, rect, pop, enter } from "./lottie-kit.mjs";
/** Chapter-style heading (as in lora-01-net) + a small grey tag naming the library that drew the scene. */
export function heading(n, title, lib) {
  return [
    shapeLayer({ name: "Heading badge", at: [100, 80], shapes: [styled(ellipse({ d: 44 }), fill(K.ink))], motion: [pop(2)] }),
    text({ name: "Heading number", str: `${n}`, at: [100, 80], size: 24, weight: 800, color: K.card, motion: [pop(2)] }),
    text({ name: "Heading title", str: title, at: [140, 80], align: "left", size: 34, weight: 600, color: K.ink, maxWidth: 1300, motion: [enter(4, { dy: 12 })] }),
    text({ name: "Heading library", str: lib, at: [1820, 80], align: "right", size: 24, weight: 400, color: K.label, maxWidth: 900, motion: [enter(8, { dy: 8 })] }),
  ];
}
/** A rounded chip behind a box [x0, y0, x1, y1] (e.g. a formula token), padded. */
export function chipBehind(name, box, color, motion = [], pad = [14, 10]) {
  const [x0, y0, x1, y1] = box;
  return shapeLayer({ name, at: [(x0 + x1) / 2, (y0 + y1) / 2], shapes: [styled(rect({ w: x1 - x0 + 2 * pad[0], h: y1 - y0 + 2 * pad[1], r: 14 }), fill(color))], motion });
}
/** Animated fill colour: [[frame, rgb], …]. */
export const fillKeys = (list) => ({ ty: "fl", nm: "fill", c: keys(list.map(([t, c]) => [t, [...c, 1]])), o: val(100), r: 1 });
/** Dashed stroke. */
export const dashed = (color, width = 3, dash = 14, gap = 10) => ({
  ...stroke(color, width), d: [{ n: "d", nm: "dash", v: val(dash) }, { n: "g", nm: "gap", v: val(gap) }, { n: "o", nm: "offset", v: val(0) }],
});
