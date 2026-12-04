# The question loop

The learner asks from the lesson page. Each question is saved to
`<home>/<course>/questions/<qid>/question.json` with the lesson, the time, the scene and that scene's narration.
You pick questions up with `openclass next` and reply with `openclass answer`.

```bash
openclass next                       # waits up to 9 min; --timeout S to change
# exit 0 → a question block, e.g.
#   question: q003-mx4fwsl0
#   course: lora-math
#   lesson: 01-math-tour
#   at: 0:31
#   scene: grid (4.4s into it)
#   scene build: /Users/you/OpenClass/lora-math/lessons/01-math-tour/scenes/grid/build.mjs
#   narration for this scene: …
#   the learner asks: why is B tall and thin?
openclass answer lora-math q003-mx4fwsl0 <<'MD'
…your answer in markdown…
MD
# exit 0 may also be a video request: "video for question: <qid>" with the learner's question and your text answer.
#   The learner pressed "Explain with a video": follow answer-video.md.
# exit 2 → "no question yet": run openclass next again
# exit 3 → another session is listening: tell the learner, stop
```

- One session listens at a time. While you write an answer the page still shows that someone is listening
  (for up to 10 minutes); the page tells the learner to run `/openclass` when nobody is.
- Add `--suggest-video` to `openclass answer` when a picture or animation would explain far better than text, or the
  answer needs several steps. The page then offers the learner a highlighted "Explain with a video" button.
- Questions and video requests come oldest first. A question you claimed shows "Waiting for your agent…" until you answer.
- To see what the learner saw, render the moment: `openclass still <course> <lesson> <scene> <frame>`, where the
  frame is the seconds-into-scene times 30.
- Keep looping until the learner says they are done.
