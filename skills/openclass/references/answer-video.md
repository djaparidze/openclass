# Answer videos (not built yet)

The learner can press "Explain with a video" under an answer. `openclass next` then returns
`video for question: <qid>`.

This step does not exist yet. Tell the learner in chat that answer videos are coming, then mark the request:

```bash
openclass video <course> <qid> --later
```

The page then shows "Not available yet" under that answer. Keep listening with `openclass next`.
