# OpenClass Foundation Implementation Plan (plan 1 of 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The first usable OpenClass:
- the Lottie engine and the math library, with the LoRA examples as a course
- a local server and a shadcn web app with the home, course details and lesson player pages
- `/openclass new`
- asking a question while watching, answered as text by the running Claude Code or Codex session through
  `openclass next` / `openclass answer`
- the skill files

**Architecture:**
- **Engine:** a Node package `openclass`. The engine is ported from Ribbler Studio, with the Ribbler-only parts
  removed. Scene `build.mjs` files import `openclass/kit` and `openclass/math`, which a Node module hook maps
  onto the package.
- **Courses:** plain folders under `~/OpenClass`.
- **Server:** a dependency-free Node HTTP server. It serves the JSON API, the course files, server-sent events and
  the built React app.
- **Agent listening:** the agent runs `openclass next`, which blocks until a question is waiting, and replies with
  `openclass answer`.

**Tech Stack:**
- Node ≥ 22 (ESM)
- canvaskit-wasm 0.41 (Skottie)
- d3-shape, d3-scale, d3-scale-chromatic, d3-contour, d3-array, mathjax-full 3.2.1, ml-matrix 6.15
- React 19 + Vite 7 + Tailwind v4 + shadcn/ui + react-router 7
- vitest, Playwright

**Spec:** `docs/superpowers/specs/2026-11-30-openclass-design.md`

**Later plans** (not in this one):
- **Plan 2:** "Make this a scene" answer scenes with the overlay and Skip, plus YouTube sources (yt-dlp captions,
  IFrame player, transcript window).
- **Plan 3:** studio edit mode, voice (ElevenLabs, Deepgram, Kokoro + whisper.cpp timings), `openclass render`
  with the playlist text, and `openclass doctor`.

## Global Constraints

- **Repo:** `~/Development/lasharela/openclass`. GitHub `lasharela/openclass`. Licence MIT.
- **Course home:** `~/OpenClass` by default, overridable with `OPENCLASS_HOME`. Settings go in
  `~/.openclass/config.json`, mode 600.
- **No API keys, ever.** OpenClass never calls a model. All the thinking is done by the agent session.
- **Nothing Ribbler-only in the repo:** no 9:16, platforms, endings, sfx, brand palette, covers, publish or
  carousels. No personal paths, keys or channel IDs.
- **UI is shadcn/ui only:** components from `npx shadcn@latest add …`, Tailwind v4 tokens.
  - No layers panel.
  - No milliseconds, frame numbers or layer names anywhere in the UI.
  - All times are shown as `m:ss`.
- **No video rendering by default.** Lessons play live as Lottie in the browser.
- **Lessons are 1920×1080 at 30 fps.** Audio is optional (`"audio": null` plays silently on a wall clock).
- **Fonts are bundled:** Geist, Geist-SemiBold, Geist-ExtraBold, DMSerifDisplay-Regular and Caveat-Bold, all OFL,
  in `fonts/`.
- **Default server port:** 3360. If it's busy, use the first free port above it.
- **Copy on the "no listener" banner:** "Run `/openclass` in Claude Code or Codex to get answers."

## Review Focus

1. **The agent session dies mid-loop.** A stale lock from a dead PID must not block the next `/openclass`, and the
   UI must show "no listener" within 10 s. Tests: Task 4 `stale lock is taken over`, Task 6 `listener goes away`.
2. **`openclass next` outlives the agent's shell timeout.** It must return on its own before 9 minutes with exit
   code 2 and the text `no question yet`, so the agent can loop. Test: Task 4 `next times out`.
3. **A question asked while the agent is busy with another one** must queue, and be delivered next in the order it
   was asked. Test: Task 4 `queue order`.
4. **A course or lesson folder that is half-made** (no `project.json`, a missing `lottie.json`, a scene with a build
   error) must show as planned or broken in the UI. It must never blank the home page. Tests: Task 2 `status of
   partial lessons`, Task 8 `broken scene shows message`.
5. **Course titles with spaces, accents or slashes** must give a safe, unique slug. Paths may not escape
   `OPENCLASS_HOME`, so `../` in a URL returns 404. Tests: Task 2 `slugify`, Task 6 `no path escape`.

---

## File structure

```
openclass/
  package.json                 name "openclass", bin {openclass: bin/openclass.mjs}, type module, exports ./kit ./math
  bin/openclass.mjs            CLI entry: dispatches subcommands
  engine/
    lottie-kit.mjs             port of Ribbler lottie-kit (no sfx, no brand palette; fonts from <pkg>/fonts)
    math.mjs                   port of lora-math-examples/scenes/_lib.mjs (imports ./lottie-kit.mjs)
    hook.mjs, register.mjs     ESM resolve hook: openclass/* + bare deps resolve from the package
    lib.mjs                    canvasKit(), loadLesson(dir), loadScene(ck, dir, id, fonts)
    build.mjs                  buildLesson(dir, {scene?}): runs scenes/<id>/build.mjs with the hook, then fills project.json slots
    check.mjs                  checkLesson(dir) → {ok, problems[]}
    still.mjs                  stills(dir, scene, frames, {sheet}) → png paths
  core/
    home.mjs                   homeDir(), slugify(), listCourses(), readCourse(), createCourse()
    status.mjs                 lessonStatus(dir) → "planned"|"scripted"|"built"|"broken"
    inbox.mjs                  addQuestion(), listQuestions(), next(), answer(), listener lock
    context.mjs                questionContext(course, lesson, at) → scene, script section
  server/server.mjs            startServer({home, port}) → {url, close}
  app/                         Vite + React + shadcn (pages: Home, Course, Lesson; components: LottiePlayer, AskPanel)
  skills/openclass/SKILL.md    + references/{course-workflow,scene-rules,math-lib,answering,listening}.md
  examples/lora-math/          a complete example course (course.json, course.md, lessons/01-math-tour/…)
  fonts/                       the five OFL fonts + OFL.txt
  test/                        vitest (*.test.mjs), e2e/*.spec.ts (Playwright)
```

## Course format (used by all tasks)

```jsonc
// <home>/<slug>/course.json
{ "title": "LoRA, visually", "description": "…", "kind": "generated", "created": "2026-12-01",
  "lessons": [{ "id": "01-math-tour", "title": "A tour of the math" }] }
// <home>/<slug>/lessons/<id>/project.json  (same shape as Ribbler's, minus Ribbler fields)
{ "title": "A tour of the math", "fps": 30, "size": [1920, 1080], "audio": null, "duration": 70,
  "fonts": ["Geist.ttf", "Geist-SemiBold.ttf", "Geist-ExtraBold.ttf", "DMSerifDisplay-Regular.ttf", "Caveat-Bold.ttf"],
  "scenes": [{ "id": "formula", "start": 0, "end": 13 }] }
// <home>/<slug>/questions/<qid>/question.json
{ "id": "q001-…", "lesson": "01-math-tour", "at": 31.4, "text": "why is B tall and thin?",
  "status": "pending"|"working"|"answered", "asked": "<iso>", "context": { "scene": "grid", "sceneAt": 4.4, "script": "…" } }
// answer: <home>/<slug>/questions/<qid>/answer.md
```

- Font names in `project.json` are bare file names resolved from `<pkg>/fonts/`.
- `script.md` is narration with one `## <scene-id>` section per scene.

---

### Task 1: Repo, engine port and module hook

**Files:**
- Create: `package.json`, `.gitignore`, `LICENSE` (MIT, 2026, holder = `git config user.name`), `fonts/*` (copy from `~/Learning/tools/lottie-studio/shared/fonts/`: the five TTFs + OFL texts)
- Create: `engine/lottie-kit.mjs` (from `~/Learning/tools/lottie-studio/scripts/engine/lottie-kit.mjs`), `engine/math.mjs` (from `videos/lora-math-examples/scenes/_lib.mjs`), `engine/hook.mjs`, `engine/register.mjs`, `engine/lib.mjs`, `engine/build.mjs`
- Create: `examples/lora-math/` with `course.json`, `course.md`, `lessons/01-math-tour/{project.json,script.md,scenes/<5 ids>/build.mjs}` (copy the five `build.mjs`; change imports to `openclass/kit` and `openclass/math`)
- Test: `test/engine.test.mjs`

**Interfaces:**
- Produces: `buildLesson(dir: string, opts?: {scene?: string}) → Promise<{built: string[], failed: {id, error}[]}>`.
  It writes `scenes/<id>/lottie.json` and sets each scene's `start`/`end` in `project.json` from `op/30`, back to
  back, and `duration` to their sum (the logic of `lora-math-examples/build-all.mjs`).
- Produces: `canvasKit()`, `loadLesson(dir) → {dir, project, fonts}`, `loadScene(ck, dir, id, fonts) → {doc, anim, error}`.
- Produces: package exports `openclass/kit` → `engine/lottie-kit.mjs` and `openclass/math` → `engine/math.mjs`.

- [ ] **Step 1:** `git init`, write `package.json` (deps listed in Tech Stack; scripts `test: vitest run`, `e2e: playwright test`), `npm i`.
- [ ] **Step 2: Write the failing test** `test/engine.test.mjs`:
  - `builds the example lesson`: copy `examples/lora-math` to a temp dir, then run
    `await buildLesson(tmp + "/lessons/01-math-tour")`. Expect `failed` to be `[]` and `built` to equal
    `["formula","spectrum","grid","landscape","outer"]`. Expect `project.json` `duration` to be `70` and scene
    `outer` to have `{start: 57, end: 70}`.
  - `scene build error is reported, not thrown`: write a `build.mjs` that throws. Expect
    `failed[0].error` to contain the thrown message.
- [ ] **Step 3:** Run `npx vitest run test/engine.test.mjs`. Expected: FAIL (module not found).
- [ ] **Step 4: Port the kit.**
  - Delete `sfx()`, `SFX_DIR` and `brandSfx`, plus the `sfx.json` writing in `write()`.
  - Delete the Ribbler brand palette export.
  - Font dirs become `[fileURLToPath(new URL("../fonts", import.meta.url))]`.
  - `math.mjs` imports `./lottie-kit.mjs`.
- [ ] **Step 5: Write `hook.mjs`, `register.mjs` and `buildLesson`.**
  - `hook.mjs` maps `openclass/kit` and `openclass/math` to their files. Any other bare specifier that fails to
    resolve is resolved again with `parentURL` set to the package root, so course folders need no `node_modules`.
  - `register.mjs` calls `module.register("./hook.mjs", import.meta.url)`.
  - `buildLesson` runs each scene with `node --import <pkg>/engine/register.mjs scenes/<id>/build.mjs` and the lesson
    dir as cwd. It collects stderr on a non-zero exit.
- [ ] **Step 6:** Run the tests. Expected: PASS.
- [ ] **Step 7:** Commit `feat: engine port, math lib, example course`.

### Task 2: Course home and status

**Files:** Create `core/home.mjs`, `core/status.mjs`; Test `test/home.test.mjs`

**Interfaces:**
- Produces:
  - `homeDir() → string`: `OPENCLASS_HOME` or `~/OpenClass`, created if missing. If it's empty, `examples/lora-math`
    is copied in as `lora-math`.
  - `slugify(title) → string`
  - `listCourses(home) → CourseSummary[]`, where `CourseSummary = {slug, title, description, kind, lessons: {id,
    title, status}[], openQuestions: number}`
  - `readCourse(home, slug) → CourseSummary & {plan: string|null}`. `plan` is the contents of `course.md`. It throws
    `NotFound` for an unknown slug.
  - `createCourse(home, {title, description}) → slug`. It writes `course.json` with `lessons: []` and `kind:
    "generated"`.
- Produces: `lessonStatus(lessonDir) → "planned"|"scripted"|"built"|"broken"`.
  - `planned`: there's no `script.md`.
  - `scripted`: `script.md` exists, but not every scene has a `lottie.json`.
  - `built`: every scene in `project.json` has a parseable `lottie.json`.
  - `broken`: `project.json` or a `lottie.json` is unparseable.

- [ ] **Step 1: Write the failing tests.**
  - `slugify`: `"LoRA, visually!"` gives `"lora-visually"`. `"Ünïcode / slashes"` gives `"unicode-slashes"`. A
    second `createCourse` with the same title gives `"lora-visually-2"`. `""` throws.
  - `seeds the example`: an empty home leads `listCourses` to return the slug `lora-math` with one lesson whose status
    is `built`, after `buildLesson` has run on it.
  - `status of partial lessons`:
    - a lesson dir with only `course.json` entry → `planned`
    - `script.md` without `lottie.json` → `scripted`
    - garbage in `project.json` → `broken`
    - `listCourses` doesn't throw on any of them
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. `openQuestions` counts the `questions/*/question.json` files whose status isn't
  `answered`.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat: course home, slugs, lesson status`.

### Task 3: check and still

**Files:** Create `engine/check.mjs`, `engine/still.mjs` (from the studio versions, without brand.json/sfx catalog/`--dir` mode); Test `test/check.test.mjs`

**Interfaces:**
- Produces:
  - `checkLesson(dir, scene?) → Promise<{ok: boolean, problems: string[]}>`. The checks are the same as the
    studio's: parse, Skottie build, `fr`/`w`/`h` match, the scene's `op` covers its slot, fonts are known, and text
    renders.
  - `stills(dir, scene, frames: number[], {sheet?: boolean, scale?: number}) → Promise<string[]>`. It writes PNGs to
    `<lesson>/.stills/`.

- [ ] **Step 1: Write the failing tests.**
  - The built example gives `{ok: true}`.
  - Removing `Geist.ttf` from `project.json` fonts gives a problem containing `font`.
  - `stills(dir, "grid", [0, 120])` gives two existing PNG files of size 1920×1080. Read the PNG header bytes 16–23.
- [ ] **Step 2:** Run. FAIL. **Step 3:** Port. **Step 4:** Run. PASS.
- [ ] **Step 5:** Commit `feat: check and stills`.

### Task 4: Question inbox and listener lock

**Files:** Create `core/inbox.mjs`, `core/context.mjs`; Test `test/inbox.test.mjs`

**Interfaces:**
- Produces:
  - `addQuestion(home, slug, {lesson, at, text}) → Question`. The ids are `q001-<base36 time>`, counted per course.
  - `listQuestions(home, slug, lesson?) → Question[]` with `answer: string|null`, sorted by `asked`.
  - `next(home, {timeoutMs = 540_000, pollMs = 500}) → Promise<Question & {course: string} | null>`. It claims the
    oldest pending question across all courses (status `working`) and returns `null` on timeout.
  - `answer(home, slug, qid, markdown) → Question` (status `answered`).
  - `acquireListener(home) → release()`: the lock is `<home>/.listener.json`, `{pid, since, beat}`, and the
    heartbeat is refreshed every 5 s while `next` runs. It throws `ListenerBusy` if another live PID holds it.
  - `listenerAlive(home) → boolean`: the PID is alive and `beat` is less than 15 s old.
- Produces: `questionContext(home, slug, lesson, at) → {scene, sceneAt, script}`. `scene` is the scene whose
  `[start, end)` holds `at`. `script` is that scene's `## <id>` section of `script.md`, or `""`.

- [ ] **Step 1: Write the failing tests.**
  - `queue order`: add q1 then q2. `next` returns q1, then q2.
  - `next times out`: `next(home, {timeoutMs: 300})` resolves `null` in less than 1 s.
  - `answer round trip`: after `answer`, `listQuestions` shows `status: "answered"` and the `answer` text.
  - `context`: `at: 31.4` in the example gives `{scene: "grid", sceneAt: 4.4}`. `sceneAt` is rounded to 0.1.
  - `stale lock is taken over`: write `.listener.json` with `pid: 999999`. `acquireListener` succeeds.
  - `live lock refuses`: the lock holds `process.pid` of a spawned `sleep 5` child, so `ListenerBusy` is thrown.
  - `bad input`: `at < 0`, empty text and an unknown lesson each throw.
- [ ] **Step 2:** Run. FAIL. **Step 3:** Implement. Writes go to a temp file and are then renamed. **Step 4:** Run.
  PASS.
- [ ] **Step 5:** Commit `feat: question inbox and listener lock`.

### Task 5: CLI

**Files:** Create `bin/openclass.mjs`; Test `test/cli.test.mjs`

**Interfaces:**
- Consumes: Tasks 1–4. `startServer` comes from Task 6; until then, `serve` may import lazily.
- Produces these commands. All of them accept `--home <dir>`.
  - `openclass serve [--port N] [--open]`: prints `OpenClass → http://localhost:N`.
  - `openclass next [--timeout S]`: acquires the listener lock and waits.
    - When a question arrives, it prints a block with `course`, `lesson`, `at m:ss`, `scene`, the scene build path,
      the script section and the question text, then exits 0.
    - On timeout it prints `no question yet` and exits 2.
    - If the lock is busy, it prints `another session is already listening` and exits 3.
  - `openclass answer <course> <qid> [--file f | stdin]`
  - `openclass new --title T --description D`: prints the slug and the course path.
  - `openclass build <course> <lesson> [scene]`
  - `openclass check <course> <lesson> [scene]`: exits 1 on any problem.
  - `openclass still <course> <lesson> <scene> <frames,…> [--sheet]`
  - `openclass list`
- `--help` lists exactly these commands.

- [ ] **Step 1: Write the failing tests** (spawn the bin with a temp `--home`):
  - `new` then `list` shows the title.
  - `next --timeout 1` exits 2 with `no question yet`.
  - For the full flow: add a question through `core/inbox`, then `next` exits 0 and its output contains the question
    text and `scene: grid`. Then `answer lora-math <qid>` with stdin `"Because r is small."`, and `listQuestions`
    shows it answered.
  - `check` on the example exits 0.
- [ ] **Step 2:** Run. FAIL. **Step 3:** Implement with `node:util` `parseArgs`. **Step 4:** Run. PASS.
- [ ] **Step 5:** Commit `feat: openclass CLI`.

### Task 6: Server

**Files:** Create `server/server.mjs`; Test `test/server.test.mjs`

**Interfaces:**
- Produces: `startServer({home, port = 3360, appDir = <pkg>/app/dist}) → Promise<{url, close()}>`.

Routes:

| Method | Path | Returns |
|---|---|---|
| GET | `/api/courses` | `CourseSummary[]` |
| POST | `/api/courses` | `{title, description}` → 201 `{slug}`. An empty title gives 400. |
| GET | `/api/courses/:slug` | `readCourse` |
| GET | `/api/courses/:slug/lessons/:id/project` | `project.json` |
| GET | `/api/courses/:slug/questions?lesson=` | `listQuestions` |
| POST | `/api/courses/:slug/questions` | `{lesson, at, text}` → 201 Question |
| GET | `/api/listener` | `{alive: boolean}` |
| GET | `/api/events` | SSE. It sends `question` (`{course, id, status}`) when any question file changes, polling the home every 1 s, and `listener` (`{alive}`) when that changes. |
| GET | `/files/:slug/*` | Course files. Paths are resolved under `home/slug`; anything outside gives 404. |
| GET | `/fonts/*` | `<pkg>/fonts` |
| GET | `/canvaskit/*` | Files from `canvaskit-wasm/bin/full/` |
| GET | anything else | `app/dist/index.html` (SPA) |

- [ ] **Step 1: Write the failing tests** (start on port 0, use `fetch`):
  - `courses list` includes `lora-math`.
  - `create course` → 201, and a second GET lists it.
  - `no path escape`: `/files/lora-math/../../etc/passwd` and the `%2e%2e` form both give 404.
  - `ask → event`: open `/api/events`, POST a question, and expect a `question` event with status `pending` within
    3 s. Then call `answer()` and expect an `answered` event.
  - `listener goes away`: acquire the lock, then release it, and expect `/api/listener` to give `{alive: false}`
    within 10 s.
- [ ] **Step 2:** Run. FAIL. **Step 3:** Implement with `node:http` and no framework. **Step 4:** Run. PASS.
- [ ] **Step 5:** Commit `feat: local server, API and events`.

### Task 7: App shell and Home page (shadcn)

**Files:**
- Create: `app/` via `npm create vite@latest app -- --template react-ts`, then Tailwind v4 (`@tailwindcss/vite`),
  then `npx shadcn@latest init` (base colour neutral; the background matches paper `#F4F3EF`) and
  `npx shadcn@latest add button card dialog input textarea badge separator scroll-area sonner tooltip skeleton`.
- Create: `app/src/main.tsx` (router), `app/src/lib/api.ts`, `app/src/pages/Home.tsx`,
  `app/src/components/NewCourseDialog.tsx`.
- Modify: `app/vite.config.ts` (proxy `/api`, `/files`, `/fonts` and `/canvaskit` to `OPENCLASS_API` or
  `http://localhost:3360`; `build.outDir` stays `app/dist`), and the root `package.json` scripts: `dev` runs the
  server on 3360 and Vite together; `build` runs `vite build` in `app`.
- Test: `test/e2e/home.spec.ts` (Playwright `webServer`: `node bin/openclass.mjs serve --home <tmp> --port 3399`
  after `npm run build`).

**Interfaces:**
- Produces: `api.ts` exports `getCourses()`, `getCourse(slug)`, `createCourse({title, description})`,
  `getProject(slug, lesson)`, `getQuestions(slug, lesson)`, `ask(slug, {lesson, at, text})`,
  `events(onEvent) → close`. Types mirror Task 2 and Task 4.
- Routes: `/` Home, `/c/:slug` Course, `/c/:slug/:lesson` Lesson.

- [ ] **Step 1: Write the failing e2e test.**
  - Home shows a card titled `LoRA, visually`, using the example's `course.json` title.
  - Clicking **New course** opens a dialog with the fields **Title** and **Description**. Submitting it navigates to
    `/c/<slug>`.
  - Submitting with an empty title shows `Give the course a title`.
- [ ] **Step 2:** Run `npx playwright test home`. FAIL.
- [ ] **Step 3: Implement Home.**
  - A header with `OpenClass` and the **New course** button.
  - A grid of course `Card`s showing title, description clamped to 2 lines, `n lessons`, and a `Badge` with the open
    questions count when it's above 0.
  - An empty state: "No courses yet. Click New course or run `/openclass new` in your agent."
  - No stats or charts.
- [ ] **Step 4:** Run. PASS.
- [ ] **Step 5:** Commit `feat: app shell, home page, new course dialog`.

### Task 8: Lottie player component

**Files:**
- Create: `app/src/player/clock.ts` (port of `src/clock.ts`, plus a silent wall-clock mode when there's no audio),
  `app/src/player/scenes.ts` (port of `src/scenes.ts` without sfx, endings, platforms or wide mode),
  `app/src/components/LottiePlayer.tsx`
- Test: `test/e2e/player.spec.ts`

**Interfaces:**
- Produces:
  ```tsx
  <LottiePlayer
    base={`/files/${slug}/lessons/${lesson}`}
    project={Project}
    markers={{at: number; id: string}[]}
    onTime={(t: number) => void}
    onPause={(t: number) => void}
    seekTo?: number
  />
  ```
  - It shows a 16:9 canvas, a Play/Pause `Button`, a shadcn `Slider` scrubber with marker dots, `m:ss / m:ss` time,
    and Space to play or pause.
  - It sets `data-ready="1"` on its root once the first requested frame is drawn.
- CanvasKit loads from `/canvaskit/canvaskit.wasm` and fonts from `/fonts/<name>`.

- [ ] **Step 1: Write the failing e2e tests.**
  - `draws the example`: open `/c/lora-math/01-math-tour?t=30`, wait for `[data-ready="1"]`, and screenshot the canvas.
    More than 2% of the pixels must differ from paper `#F4F3EF`.
  - `time format`: the time label matches `/^\d+:\d\d \/ 1:10$/`.
  - `broken scene shows message`: in a temp home, corrupt `scenes/grid/lottie.json`. Seeking to 30 s shows
    `This scene could not be loaded` over the canvas, and the other scenes still draw.
- [ ] **Step 2:** Run. FAIL. **Step 3:** Implement (the render loop is like `src/main.ts`'s `draw()`, minus hit-testing and layers). **Step 4:** Run. PASS.
- [ ] **Step 5:** Commit `feat: live Lottie player`.

### Task 9: Course details and Lesson page with Ask panel

**Files:**
- Create: `app/src/pages/Course.tsx`, `app/src/pages/Lesson.tsx`, `app/src/components/AskPanel.tsx`,
  `app/src/components/ListenerBanner.tsx`
- Test: `test/e2e/ask.spec.ts`

**Interfaces:**
- Consumes: `api.ts` (Task 7), `LottiePlayer` (Task 8), `openclass answer` (Task 5)

**Behaviour:**
- **Course page:**
  - title, description, and the plan (`course.md` as markdown, using `react-markdown`)
  - the lesson list, each with a status `Badge` (Planned / Scripted / Ready / Needs fixing) and its question count
  - a lesson links to `/c/:slug/:lesson` once it's built
- **Lesson page:**
  - The player is on the left. On the right are the **chapters** (scene ids shown as titles from the `script.md`
    headings, click to jump) and the **Ask** panel.
  - Pausing focuses the Ask textarea, labelled "Ask about this moment (m:ss)".
  - Sending a question posts it, which adds a marker. While it's waiting the panel shows "Waiting for your agent…",
    and the answer appears through SSE without a reload.
  - Past questions are listed newest first. Clicking one seeks to its time.
- **ListenerBanner:** when `/api/listener` says `alive: false`, an alert shows: "Run `/openclass` in Claude Code or
  Codex to get answers."

- [ ] **Step 1: Write the failing e2e test** `ask round trip`:
  - Open the lesson, seek to 31 s, pause, type `why is B tall and thin?` and send.
  - Expect a marker and "Waiting for your agent…".
  - In the test, run `node bin/openclass.mjs next --home <tmp> --timeout 5`. Its output contains `scene: grid`.
  - Pipe `Because r is small.` to `openclass answer lora-math <qid>`.
  - Expect the answer text in the panel within 5 s.
  - Also: the banner is visible before `next` runs.
- [ ] **Step 2:** Run. FAIL. **Step 3:** Implement. **Step 4:** Run. PASS.
- [ ] **Step 5:** Commit `feat: course page, lesson page, ask panel`.

### Task 10: The skill

**Files:**
- Create: `skills/openclass/SKILL.md` and `skills/openclass/references/`:
  - `course-workflow.md`, adapted from `~/Learning/CLAUDE.md` steps 1–3. It covers questions first and stopping for
    approval, `course.md`, `script.md`, and scenes. Drop HyperFrames, Breeze and dramba.
  - `scene-rules.md`: the animation rules and review loop from memory `learning-animation-rules`, plus "one new thing
    per beat".
  - `math-lib.md`: the `engine/math.mjs` API, with one example per helper, pointing to `examples/lora-math`.
  - `answering.md`: `~/Learning/3b1b-spike/ANSWERING.md`, with the substance unchanged and Lasha's name replaced
    by "the learner".
  - `listening.md`: the `next` / `answer` loop.
- Test: `test/skill.test.mjs`

**Content requirements for SKILL.md:**
- frontmatter `name: openclass` and a `description` that names its triggers (make a course, learn a topic, ask about
  a lesson, `/openclass`)
- a command table: `/openclass` learning mode, `/openclass new`, `/openclass studio` (marked as coming in a later
  version), `/openclass render` (later)
- how to start: `npx openclass serve --open`, then the loop:
  1. run `openclass next`
  2. answer in `answering.md` style
  3. run `openclass answer`
  4. on exit 2, run `next` again
  5. on exit 3, tell the user another session is listening
- A text answer is a few short paragraphs. No video in v1.

- [ ] **Step 1: Write the failing test.** Every `openclass <word>` command named in `SKILL.md` and its references,
  except `studio`, `render` and `doctor`, appears in the output of `node bin/openclass.mjs --help`. Every file the
  skill links to exists.
- [ ] **Step 2:** Run. FAIL. **Step 3:** Write the files. **Step 4:** Run. PASS.
- [ ] **Step 5:** Commit `feat: openclass skill`.

### Task 11: README, end-to-end check, GitHub

**Files:** Create `README.md` (what it is, install with `npx skills add lasharela/openclass` + `npm i -g openclass`, quick start, screenshots later, licence, credits for fonts and libraries)

- [ ] **Step 1:** Run `npm test && npm run build && npx playwright test`. Expected: all pass.
- [ ] **Step 2:** Do a manual pass in a real browser. Open `/`, then the course, then the lesson. Play, pause, ask,
  run `openclass next` in this session, answer, and see the answer appear. Take a screenshot of each page and check
  there are no milliseconds or frame numbers on any of them.
- [ ] **Step 3:** Commit `docs: README`.
- [ ] **Step 4:** Ask Lasha, then create `lasharela/openclass` with `gh repo create lasharela/openclass --private
  --source . --push`. Making it public is Lasha's call later.
