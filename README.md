# OpenClass

Courses with an AI teacher inside, on your own machine.

- **Make a course** from a title and a description. Your agent (Claude Code or Codex) plans the lessons, asks you to
  approve them, then builds each lesson as live **Lottie** animation, with real math: formulas, graphs, matrices,
  contour maps, all computed at build time.
- **Learn from it** in the browser. Pause anywhere and ask "what is this?". Your agent answers in the page.
- **No API keys.** OpenClass never calls a model. The agent session you already run does the thinking; OpenClass
  supplies the tools, the course format and the player.

> Status: early. This version has the engine, the course pages, the live player and text answers.
> Next: answer scenes played in place, YouTube videos and playlists as courses, an editing mode, voice and MP4 rendering.

## Install

```bash
# the skill (Claude Code, Codex, …)
npx skills add lasharela/openclass
# the CLI and the local app
git clone https://github.com/lasharela/openclass && cd openclass
npm install && npm --prefix app install && npm run build && npm link
```

Requires Node 22 or newer.

## Use

In Claude Code or Codex:

- `/openclass` starts the app (http://localhost:3360) and listens for your questions.
- `/openclass new` starts a new course: you give a title and a description, it plans, you approve.

Or by hand:

```bash
openclass serve --open                       # the app; your courses live in ~/OpenClass
openclass new --title "Fourier, slowly" --description "Waves as sums of circles"
openclass build <course> <lesson>            # build a lesson's scenes
openclass check <course> <lesson>            # validate them
openclass next                               # (agent) wait for a question
openclass answer <course> <question-id>      # (agent) answer it, markdown on stdin
```

A first course, **LoRA, visually**, is copied into `~/OpenClass` on the first run so there is something to watch.

## How it fits together

```
skills/openclass/   the skill: workflow, scene rules, math library guide, how to answer
bin/openclass.mjs   the CLI the skill drives
engine/             Lottie kit + math library (MathJax, d3, ml-matrix → plain Lottie), build, check, stills
core/               courses on disk, the question inbox, the listener lock
server/             local HTTP server: JSON API, course files, server-sent events
app/                the web app (React, shadcn/ui): home, course page, lesson player with the Ask panel
examples/lora-math/ the example course
```

A course is a plain folder: `course.json`, `course.md` (the plan), `lessons/<id>/{script.md, project.json,
scenes/<scene>/build.mjs → lottie.json}`, `questions/<id>/{question.json, answer.md}`.

## Develop

```bash
npm test          # unit tests (vitest)
npm run e2e       # builds the app, then browser tests (Playwright)
npm run dev       # server on 3360 + Vite with hot reload
```

## Credits

- The Lottie kit started as Ribbler Studio's scene kit.
- Rendering: [CanvasKit / Skottie](https://skia.org/docs/user/modules/canvaskit/) (BSD-3).
- Math: [MathJax](https://www.mathjax.org/) (Apache-2.0), [d3](https://d3js.org/) (ISC), [ml-matrix](https://github.com/mljs/matrix) (MIT).
- Fonts (SIL OFL 1.1): Geist, DM Serif Display, Caveat — licences in `fonts/`.
- UI: [shadcn/ui](https://ui.shadcn.com/) (MIT).

## Licence

MIT
