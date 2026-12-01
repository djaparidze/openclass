# The math library (`openclass/math`)

Everything is computed at build time and written as plain Lottie shapes. The bundled libraries can be imported
from any scene: `d3-shape`, `d3-scale`, `d3-scale-chromatic`, `d3-contour`, `d3-array`, `ml-matrix`,
`mathjax-full`. A complete worked example of each technique: `examples/lora-math/lessons/01-math-tour/scenes/`.

| Helper | What it does | Example scene |
|---|---|---|
| `K` | Default palette (paper, ink, label, grid, W amber, B peach, A blue, delta violet, good green; `…d` = darker) | all |
| `tex(latex, {size})` | LaTeX → MathJax SVG → Lottie glyph paths, one token per top-level piece; `\class{name}{…}` makes a named token. Returns `{groups, boxes, w, h}` | formula |
| `texLayer({name, latex, at, size, reveal, stagger})` | A formula layer revealed token by token; returns `{layer, boxes}` (boxes = screen rectangles of named tokens) | formula, grid |
| `chipBehind(name, box, color, motion, pad)` | Rounded highlight behind a token box | formula |
| `shape(points, closed)`, `sh(shape)` | Raw Lottie path from points; as a path item | grid |
| `morph([[frame, shape], …], curve)` | Animated path: same vertex count in every key; Lottie interpolates vertex by vertex | grid, spectrum |
| `transform(shape, [a, b, c, d, e, f])` | Affine transform of a raw shape | — |
| `parseSvg(d)` | SVG path data (M L H V Q T C S Z) → raw shapes | — |
| `curve(points, d3Curve)` | Smooth curve through points with a d3-shape curve (`curveMonotoneX`, `curveCatmullRom`…) | spectrum, landscape |
| `arrow(a, b, {head})` | `[shaft, head]` raw shapes | grid, landscape |
| `draw(name, shapes, styles, motion)` | A shape layer from raw shapes | — |
| `fillKeys([[frame, rgb], …])` | Animated fill colour | spectrum |
| `dashed(color, width, dash, gap)` | Dashed stroke | grid, landscape |
| `heading(n, title, tag)` | Chapter heading with a number | all |

## Techniques

- **Function graphs**: sample the function in JS, map with `d3-scale`, draw with `curve(points, curveMonotoneX)`,
  reveal with `drawOn`.
- **Linear maps (3Blue1Brown style)**: transform grid lines and basis vectors in JS, animate with `morph` between
  matrices (`grid`).
- **Level sets / heatmaps**: `d3-contour` on a sampled grid, colours from `d3-scale-chromatic`; even-odd fill
  (`{...fill(c), r: 2}`) for holes (`landscape`, `outer`).
- **Linear algebra numbers**: `ml-matrix` (SVD, products) at build time; show the real values (`spectrum`).
- **Formulas**: `texLayer` with `\class{}` tokens, chips behind the important ones (`formula`). Geist has no
  "→" or "Δ" glyph: write those in LaTeX, not in `text()`.
