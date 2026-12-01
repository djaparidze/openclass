# OpenClass — design

Date: 2026-11-30 · Status: draft for Lasha's approval · Repo: `github.com/lasharela/openclass` (to be created),
folder `~/Development/lasharela/openclass`.

Lines marked **(Lasha)** were decided by Lasha. Lines marked **(my call)** were decided by Claude while writing this
and can be changed. Unmarked lines describe what already exists.

## 1. What it is, and why

OpenClass is "a course site with an AI teacher inside, on your own machine" **(Lasha: "coursera with ai, with
dynamic videos"; name chosen to stay clear of the Coursera trademark)**. It is an open-source **skill** for the AI
agent you already use, plus the small local tools and web pages the skill drives.

With it you can:

1. **Make a course.** Give it a topic: a title and a description, nothing visual. The AI plans the lessons, writes
   the narration, builds animated scenes (Lottie, with real math: formulas, graphs, matrices, contour maps), voices
   them and renders them to MP4.
2. **Learn from a course.** Watch it in the browser, pause anywhere and ask "what is this?" or "why is B tall and
   thin?". An answer arrives in the panel. On request it becomes a short narrated scene, played in place, with
   **Skip**. Then the lesson continues.
3. **Learn from someone else's videos.** Paste a YouTube video or playlist (3Blue1Brown, for example). It plays
   from YouTube, and asking works the same way: the explanation is played over the video, then the YouTube video
   carries on.
4. **Publish.** Render the course to MP4s plus paste-ready text for a YouTube playlist (titles, descriptions,
   chapters). Uploading is done by hand.

**Why now.** Lasha has already built every piece separately:
- the Lottie studio (`~/Learning/tools/lottie-studio`)
- the math-in-Lottie examples (`videos/lora-math-examples`)
- the ask-and-answer player for 3Blue1Brown (`~/Development/lasharela/learn`, `~/Learning/3b1b-spike`)
- the feedback studio (`~/Learning/tools/studio`)
- the teaching rules (`~/Learning/CLAUDE.md`, `3b1b-spike/ANSWERING.md`)

OpenClass joins them into one installable thing that other people can use.

**Relationship to noonlab (Lasha).** OpenClass is the free, local, open-source version under `lasharela`. A
commercial cloud version for beginners will be built later under noonlab (`/Users/Shared/noonlab/learning`). Keep
the on-disk course format plain and documented so a course can move between the two later.

## 2. Who it serves

- **First user:** Lasha, a senior engineer who learns visually.
- **Next:** developers who already run Claude Code or Codex and want to learn a topic or make a course.
- **Not served by this version:** beginners who don't run an AI agent; the cloud version is for them.

## 3. Goals, non-goals, anti-goals

**Goals**
- Installs as a skill in **Claude Code, Codex, the Claude desktop app and the ChatGPT desktop app (Lasha)**. Full
  features are guaranteed only where the agent can run shell commands and a local server (Claude Code and Codex).
  The desktop apps get whatever works there, and that is acceptable (Lasha). **The v1 minimum for desktop apps (my
  call):** the SKILL.md loads there and can plan a course (`course.md`) and write scripts. No separate packaging (no
  custom GPT).
- **The thinking is done by the user's own agent session. There is no API key and OpenClass never calls a model
  (Lasha).** Someone else's local agent with a local model may work, but it is not a target (Lasha).
- Asking a question works on our own generated courses **and** on YouTube videos and playlists (Lasha).
- **Everything is saved:** questions, answers, generated scenes and notes (Lasha).
- Rendering to MP4 is required (Lasha).
- The UI is as simple as possible. The agent does most of the work through conversation (Lasha).

**Non-goals (v1)**
- No YouTube sign-in or upload, no OAuth (Lasha). The existing `youtube.mjs` is **not** carried over.
- No cloud, no accounts, no multi-user (Lasha: local first).
- No layers panel or other Ribbler editing legacy in the UI (Lasha).
- No frame capture for YouTube questions; transcript and timestamp only (Lasha: "not priority", left for later).
- Text sources (articles, PDFs) come later (Lasha).
- No Ribbler social-video features: 9:16, carousels, covers, publish/sync, sfx, brand sync (my call).

**Anti-goals (it fails even if it works if…)**
- Answers *define* instead of *explain*. "e is about 2.718" is the failure case from `ANSWERING.md`.
- The home page turns into a dashboard of charts and stats. Course intake starts with words: title, then
  description (Lasha).
- It only works with paid voice keys. A free built-in voice must exist (Lasha).
- Code or audio is shipped under a licence that blocks open-source or commercial use (see §11).

## 4. Commands

There is one skill, `openclass`, with subcommands. These are the slash commands in Claude Code; in Codex and the
desktop apps they are plain requests ("openclass new …").

| Command | What it does |
|---|---|
| `/openclass` | **Learning mode** (Lasha): starts the local server and opens the home page (courses). The session stays and answers questions asked in the page. |
| `/openclass new [topic]` | New course (Lasha): asks for a title and description, then plans it (§6). There is also a **New course** button on the home page. |
| `/openclass studio [course]` | **Create/edit mode** (Lasha): opens the course in the editor. The session stays and carries out edit requests. |
| `/openclass add <youtube url>` | Adds a YouTube video or playlist as a course (my call on the name; a paste box on the home page does the same). |
| `/openclass render [course] [lesson]` | Renders MP4s and writes the playlist text (Lasha). |
| `/openclass doctor` | Checks and offers to install the tools (node, ffmpeg, yt-dlp, whisper.cpp, voice) (my call). |

Behind these is one CLI, `openclass` (a Node bin in the repo), which the skill calls. The skill holds the know-how;
the CLI does the mechanical work (server, build, check, still, render, voice, transcripts, the question inbox).

## 5. How the agent "listens" (the core mechanism)

**Decided (Lasha):** the running agent session answers. There is no API key.

**Mechanism (my call):**
1. The page posts a question or edit request to the local server, which writes it to the course folder:
   `questions/<id>/question.json`, or `edits/<id>.json` for edits.
2. The skill tells the agent to run `openclass next` in a loop. This command blocks until a new item arrives, then
   prints it with its context: the course, the lesson, the scene, the second, the narration line, and the transcript
   window for YouTube sources.
3. The agent writes the answer to `questions/<id>/answer.md` and runs `openclass next` again. The page updates
   live (server-sent events).
4. If the learner presses **Make this a scene**, that arrives as a new item. The agent builds the scene (§7), runs
   `check`, voices it and places it.

One listening session per course handles both queues (questions and edits) (my call); `openclass next` returns
whichever item is oldest. A second session on the same course is refused with a clear message.

This works in any agent that can run a shell command, with no harness-specific hooks. If no session is listening,
the page says "Run `/openclass` in Claude Code or Codex to ask questions", and playback still works.

## 6. Making a course: topic intake

**Topic first, in words (Lasha).** This follows the existing `~/Learning/CLAUDE.md` workflow, "questions first,
then stop":

1. `/openclass new` (or the **New course** button) asks for a **title**, then a **description**: what you want to
   understand, what you already know, and how long it should be. The button opens a two-field form. The command
   asks in chat.
2. The agent researches the topic and writes `course.md`: the one idea, prerequisites, the lessons, and for each
   lesson the questions it answers. That is the `questions.md` template, moved up to course level. **It stops for
   approval.**
3. For each lesson: `script.md` (narration per scene) → scene `build.mjs` files → `check` and stills → review →
   voice → timing → the lesson plays in the browser.
4. **No video rendering by default (Lasha).** Lessons play live as Lottie in the browser. Rendering MP4s is only
   ever an explicit step (`/openclass render`).

## 7. The animation engine (bundled)

- The Lottie engine comes from the studio worktree: `lottie-kit.mjs`, `lib.mjs`, `check.mjs`, `still.mjs`, the
  CanvasKit/Skottie player, and the render pipeline generalised to **16:9 with voice**.
- The math library comes from `videos/lora-math-examples/scenes/_lib.mjs`:
  - `tex` and `texLayer`: MathJax glyphs turned into Lottie paths
  - path morphs, `parseSvg`, d3 curves, arrows, dashed lines, chips
  - examples of using d3-scale, d3-contour, d3-scale-chromatic and ml-matrix at build time
- **The five LoRA example scenes ship as reference examples** that the skill points the agent to (my call).
- The scene rules carry over: one new thing per beat, numbers are real and computed, no overlaps. So does the
  review loop: stills of each step, a reviewer pass, fix, review again (from `learning-animation-rules`).
- Fonts: Geist, DM Serif Display and Caveat, all under the OFL, bundled.

## 8. Voice

**Decided (Lasha):** ask for an **ElevenLabs** or **Deepgram** key, or offer a very light built-in voice.

- The first time a voice is needed, the skill asks which of the three to use and stores the choice and any key in
  `~/.openclass/config.json` (mode 600) (my call on location).
- **Built-in voice: Kokoro-82M through `kokoro-js` (Apache-2.0), CPU, no key (my call).** Lasha's own videos have
  used other voices and Lasha said earlier "not Kokoro" for those. It is proposed here only as the *free default
  for other users*. Piper is the alternative, but the current Piper is GPL.
- **Word timings:** ElevenLabs returns timestamps itself. For Kokoro and Deepgram, whisper.cpp listens back and
  the words are mapped onto the script (the same method as `voice-deepgram.mjs --audio`) (my call).
- **A chapter = one scene** (my call). Voice is recorded one take per lesson and cut per scene, so tone and loudness
  match. Audio and timing are stored per scene (`scenes/<id>/voice.mp3`, `timing.json`). A text fix re-voices only that
  scene, with the same voice settings and seed; if it sounds off next to its neighbours, the agent re-voices the whole
  lesson.
- Lasha's Qwen3-TTS setup on dramba stays a private option. It is not part of the product.

## 9. YouTube sources

- Paste a video or playlist URL. `yt-dlp --skip-download --write-subs --write-auto-subs` fetches metadata and
  captions only (Lasha: no video download is needed for transcripts).
- Playback is the YouTube embed (IFrame API) (Lasha).
- **Ask:** pause → the question is saved with the timestamp and the transcript from 60 seconds before to 15
  seconds after (the 3b1b spike's window) → an answer, and optionally a scene. The explanation plays in an
  **overlay on top of the paused YouTube player**, with **Skip**. When it ends or is skipped, YouTube resumes at
  the same second.
- If a video has no captions: download its audio only and transcribe it with whisper.cpp.
- Answers show as markers on the video's timeline and can be watched again (Lasha: everything saved). This follows
  the `course.json` `answers[].at` shape in `3b1b-spike`.
- `ANSWERING.md` ("discover, don't define", answer every sub-question, stay inside the video's own example) ships
  with the skill **unchanged in substance**.
- Later: capturing the paused frame using a few-second `yt-dlp --download-sections` clip (Lasha: not priority).

## 10. Pages (local web app)

Keep them few and plain (Lasha). **Built with shadcn/ui so the UI is consistent and clean (Lasha)**: React + Vite +
Tailwind + shadcn components (my call on the stack around shadcn). **The layout starts from the current Lottie studio
player, which Lasha likes ("dashboard is super")**, minus the layers panel and minus fine technical detail such as
millisecond times, frame numbers and layer names (Lasha). Times show as m:ss.

1. **Home (library):**
   - course cards: title, one line, lessons done, open questions
   - a **New course** button
   - a "Paste a YouTube link" box
   - no stats
2. **Course details (Lasha):**
   - title, description, the one idea, prerequisites
   - the lesson list, with each lesson's status (planned / scripted / built / voiced / rendered) and questions
   - an **Edit** button that opens the studio
   - the render and playlist text, once they exist
3. **Lesson player (learning mode):**
   - the video (Lottie live, or YouTube), chapters, and narration lines (click to jump)
   - the **Ask** panel with past questions and answers
   - answer markers on the timeline
   - the explanation overlay with **Skip**
4. **Studio (edit mode) (my call on the details):** a cleaned-up version of today's `tools/studio` feedback player,
   without layers:
   - the scene list, each scene's narration text, and the preview
   - **Point and tell:** pause, optionally click a spot, pick a kind (lost / too fast / voice / picture / wrong),
     and type what's wrong. This saves an edit request the agent carries out, as `comments.json` works today.
   - **Direct text edits:** fix a word in the narration in place. Only that chapter is re-voiced.
   - Every edit request shows its state (open / done) and the agent's one-line resolution.

## 10b. Where the implementation comes from (Lasha)

- **Visuals:** only the Lottie engine and the effects from the LoRA math demo (§7). Nothing visual from the
  3Blue1Brown project; the demo's Lottie effects are enough (Lasha).
- **Mechanics:** take the technical implementation from the 3Blue1Brown project (`~/Development/lasharela/learn`,
  `~/Learning/3b1b-spike`): the question inbox, the transcript window, the answer markers and the continue/replay
  flow (Lasha).
- **Answer scenes (my call, offered to Lasha):** they stay attached to their question and play as an overlay with
  Skip. They don't change the lesson. An **Add to lesson** button promotes a good one into the lesson.
- **Waiting (my call):** the text answer comes in seconds. A scene takes minutes (check, stills, fix, voice). The
  player shows "being made…", you keep watching, and a marker appears when it's ready.
- **`learn` and the 3b1b spike (my call):** they stay separate and serve as reference code only. An importer for
  their questions and answer videos can come later.

## 11. Licences and what moves into the repo

- **Ribbler Studio code** (lottie-kit, the player, the engine scripts) is reused and published inside OpenClass
  (Lasha wants this engine; **assumed: OK to open-source, confirm on approval**). It is copied in with the Ribbler-only
  parts removed.
- **OpenClass licence:** MIT (my call, confirm on approval).
- Dependencies, all of which allow open-source and commercial use:
  - CanvasKit (BSD-3)
  - d3 (ISC)
  - mathjax-full (Apache-2.0)
  - ml-matrix (MIT)
  - kokoro-js (Apache-2.0)
  - whisper.cpp (MIT)
  - yt-dlp (Unlicense)
  - ffmpeg: called as a separate program, not bundled
- No Breeze, nothing from dramba, no personal paths, keys or channel IDs in the repo.
- The LoRA examples move in as `examples/`. Lasha's own courses stay in `~/Learning`.

## 12. On-disk format (my call)

The courses folder defaults to `~/OpenClass/` (`OPENCLASS_HOME` to change it).

```
~/OpenClass/<course-slug>/
  course.json        title, description, kind: "generated" | "youtube", source url, lessons[] (id, title, status)
  course.md          the approved plan: one idea, prerequisites, lessons and their questions
  lessons/<NN-slug>/
    script.md        narration per scene
    project.json     scenes, size 1920×1080, fps 30, voice
    scenes/<id>/build.mjs → lottie.json
    scenes/<id>/voice.mp3, timing.json   (per scene, see §8)
    out/<NN-slug>.mp4
  questions/<id>/    question.json (lesson or video, at, text, context), answer.md, scene/ (optional)
  edits/<id>.json    studio edit requests and their resolutions
  out/playlist.md    titles, descriptions, chapter timestamps for YouTube
```

For a YouTube course, `lessons/` holds `<NN-videoId>/` with `info.json` and `captions.vtt` instead of scenes.

## 13. Repo layout (my call)

```
openclass/
  skills/openclass/SKILL.md        + references/: course-workflow, scene-rules, math-lib, answering (ANSWERING.md), voice, render
  bin/openclass.mjs                the CLI
  engine/                          lottie-kit, math lib, check, still, render
  app/                             local server + pages (home, course, player, studio) + Skottie player
  examples/lora-math/              the five reference scenes
  fonts/
  docs/
```

Install: `npx skills add lasharela/openclass` (the same pattern as openscreen), plus `npm i -g` or `npx openclass`
for the CLI. Codex reads the same `SKILL.md`.

## 14. Left to the builder

- The server and framework (plain Node with no framework, as today, is fine), and the page markup and design.
- How server-sent events, the inbox and locking are implemented. One listening session per course is enough.
- Generalising `render.mjs` to 16:9 with voice, and audio muxing.
- The exact `openclass doctor` install commands per OS. macOS first.
- The build order. Suggested: engine + examples + render → home, course and player pages → the ask loop →
  YouTube sources → studio → voice choices.

## 15. Later (not v1)

- Frame capture for YouTube questions.
- Text and PDF sources.
- The cloud version under noonlab: accounts, MCP, a hosted renderer.
- Interactive "now you try" scenes.
