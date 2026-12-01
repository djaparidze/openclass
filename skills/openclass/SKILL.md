---
name: openclass
description: Make courses with live Lottie lessons, and answer a learner's questions while they watch. Use when someone wants to learn a topic, make or plan a course, add a lesson, asks about a moment in a lesson, or types /openclass (also /openclass new, /openclass studio, /openclass render).
---

# OpenClass

OpenClass is a course site with an AI teacher inside, on the learner's own machine. **You are the teacher.**
OpenClass never calls a model and needs no API key: the thinking is yours, the `openclass` CLI does the
mechanical work (courses on disk, scene builds, checks, stills, the local web app and the question inbox).

Courses live in `~/OpenClass/<course>/` (or `OPENCLASS_HOME`). The format is in
[references/course-workflow.md](references/course-workflow.md).

## Commands

| The learner types | You do |
|---|---|
| `/openclass` | **Learning mode.** Start the app and listen for questions (below). |
| `/openclass new [topic]` | **New course.** Ask for a title, then a description (what they want to understand, what they know, how long). Then follow [course-workflow.md](references/course-workflow.md): plan first, stop for approval, then build lesson by lesson. |
| `/openclass studio [course]` | Editing mode. Coming in a later version: for now, take edit requests in chat and change the lesson's files. |
| `/openclass render` | MP4 rendering. Coming in a later version: lessons play live in the browser. |

## The CLI

If `openclass` is not on the PATH, run it from the OpenClass checkout: `node <checkout>/bin/openclass.mjs …`
(install once with `npm i -g github:lasharela/openclass`, or `npm link` in a clone).

- `openclass serve --open` — the app at http://localhost:3360 (home, course pages, lesson player with an Ask panel)
- `openclass new --title "…" --description "…"` — create a course folder
- `openclass build <course> <lesson> [scene]` — run scene `build.mjs` files, lay out `project.json`
- `openclass check <course> <lesson> [scene]` — validate scenes (exit 1 on problems)
- `openclass still <course> <lesson> <scene> [frames] [--sheet]` — PNG stills, to look at your own work
- `openclass thumb <course> <lesson> <scene> <frame>` — save the reviewer-picked frame as the lesson thumbnail
- `openclass next` / `openclass answer <course> <qid>` — the question loop
- `openclass list` — courses and lesson status

## Learning mode: listening for questions

1. Start the app in the background: `openclass serve --open` (keep it running; it prints the URL).
2. Tell the learner: "Open a lesson, pause, and ask. I'll answer here and in the page."
3. Loop, following [references/listening.md](references/listening.md):
   - run `openclass next` (it waits up to 9 minutes)
   - **exit 0**: it printed a question with its course, lesson, time, scene, the scene's narration and the
     scene's `build.mjs` path. Read the scene's build file if the question is about what is on screen.
     Write the answer in the style of [references/answering.md](references/answering.md), then pipe it to
     `openclass answer <course> <qid>`. Run `openclass next` again.
   - **exit 2**: no question yet. Run `openclass next` again, without comment.
   - **exit 3**: another session is already listening. Tell the learner and stop the loop.
4. In this version answers are text (markdown, a few short paragraphs). Answer scenes come later.

## Making lessons

- Plan → script → scenes → check → stills → review → fix. Details: [course-workflow.md](references/course-workflow.md).
- Scenes are Lottie, written as `scenes/<id>/build.mjs` with `openclass/kit` and `openclass/math`.
  Rules: [scene-rules.md](references/scene-rules.md). Math helpers (LaTeX, morphs, curves, d3, matrices):
  [math-lib.md](references/math-lib.md). A complete example: `examples/lora-math/` in the checkout.
- Never show milliseconds or frame numbers to the learner. Times are `m:ss`.
