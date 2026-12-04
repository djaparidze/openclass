import { describe, it, expect, beforeAll, afterAll } from "vitest";
import http from "node:http";
import { mkdtempSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { homeDir } from "../core/home.mjs";
import { answer, acquireListener } from "../core/inbox.mjs";
import { startServer } from "../server/server.mjs";

let home, srv;
beforeAll(async () => {
  process.env.OPENCLASS_HOME = mkdtempSync(join(tmpdir(), "oc-srv-"));
  home = homeDir();
  srv = await startServer({ home, port: 0, pollMs: 200 });
});
afterAll(() => srv.close());
const api = (p, init) => fetch(srv.url + p, init);
const post = (p, body) => api(p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const rawGet = (path) => new Promise((ok) => http.get({ host: "127.0.0.1", port: new URL(srv.url).port, path }, (r) => { r.resume(); ok(r.statusCode); }));

function events() {
  const got = [];
  const ctrl = new AbortController();
  (async () => {
    try {
      const r = await fetch(srv.url + "/api/events", { signal: ctrl.signal });
      const dec = new TextDecoder();
      let buf = "";
      for await (const chunk of r.body) {
        buf += dec.decode(chunk);
        let i;
        while ((i = buf.indexOf("\n\n")) >= 0) {
          const block = buf.slice(0, i); buf = buf.slice(i + 2);
          const ev = block.match(/^event: (.*)$/m)?.[1], data = block.match(/^data: (.*)$/m)?.[1];
          if (ev) got.push({ ev, data: JSON.parse(data) });
        }
      }
    } catch {}
  })();
  const waitFor = async (pred, ms = 3000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) { const hit = got.find(pred); if (hit) return hit; await new Promise((r) => setTimeout(r, 50)); }
    throw new Error("no matching event; got " + JSON.stringify(got));
  };
  return { waitFor, close: () => ctrl.abort() };
}

describe("server", () => {
  it("courses list", async () => {
    const cs = await (await api("/api/courses")).json();
    expect(cs.map((c) => c.slug)).toContain("lora-math");
  });

  it("create course", async () => {
    const r = await post("/api/courses", { title: "Fourier, slowly", description: "waves" });
    expect(r.status).toBe(201);
    expect((await r.json()).slug).toBe("fourier-slowly");
    expect((await post("/api/courses", { title: " " })).status).toBe(400);
    const one = await (await api("/api/courses/fourier-slowly")).json();
    expect(one.title).toBe("Fourier, slowly");
    expect((await api("/api/courses/nope")).status).toBe(404);
  });

  it("project and files", async () => {
    const p = await (await api("/api/courses/lora-math/lessons/01-math-tour/project")).json();
    expect(p.duration).toBe(70);
    const f = await api("/files/lora-math/lessons/01-math-tour/scenes/grid/lottie.json");
    expect(f.status).toBe(200);
    expect((await api("/fonts/Geist.ttf")).status).toBe(200);
    expect((await api("/canvaskit/canvaskit.wasm")).headers.get("content-type")).toBe("application/wasm");
  });

  it("quiz: 404 without one, 200 when valid, 422 when broken", async () => {
    const { rmSync, writeFileSync } = await import("node:fs");
    const url = "/api/courses/lora-math/lessons/01-math-tour/quiz";
    const file = join(home, "lora-math/lessons/01-math-tour/quiz.json");
    expect((await api(url)).status).toBe(404);
    const flag = async () => (await (await api("/api/courses/lora-math")).json()).lessons[0].quiz;
    expect(await flag()).toBe(false);
    const quiz = { questions: [{ q: "Rank of an outer product?", choices: ["0", "1", "2"], answer: 1, why: "One column times one row." }] };
    writeFileSync(file, JSON.stringify(quiz));
    try {
      const ok = await api(url);
      expect(ok.status).toBe(200);
      expect(await ok.json()).toEqual(quiz);
      expect(await flag()).toBe(true); // the course payload says which lessons have a quiz
      writeFileSync(file, JSON.stringify({ questions: [{ ...quiz.questions[0], answer: 7 }] }));
      const bad = await api(url);
      expect(bad.status).toBe(422);
      expect((await bad.json()).problems.join("\n")).toMatch(/answer/);
      expect((await api("/api/courses/lora-math/lessons/nope/quiz")).status).toBe(404);
      expect((await api("/api/courses/nope/lessons/01-math-tour/quiz")).status).toBe(404);
      expect(await rawGet("/api/courses/lora-math/lessons/..%2f..%2f..%2fetc/quiz")).toBe(404);
    } finally { rmSync(file, { force: true }); }
  });

  it("no path escape", async () => {
    expect(await rawGet("/files/lora-math/../../etc/passwd")).toBe(404);
    expect(await rawGet("/files/lora-math/%2e%2e/%2e%2e/etc/passwd")).toBe(404);
    expect(await rawGet("/files/..%2f..%2fetc/passwd")).toBe(404);
    expect(await rawGet("/fonts/..%2fpackage.json")).toBe(404);
  });

  it("ask → event", async () => {
    const es = events();
    try {
      const r = await post("/api/courses/lora-math/questions", { lesson: "01-math-tour", at: 31.4, text: "why is B tall and thin?" });
      expect(r.status).toBe(201);
      const q = await r.json();
      await es.waitFor((e) => e.ev === "question" && e.data.id === q.id && e.data.status === "pending");
      answer(home, "lora-math", q.id, "Because r is small.");
      await es.waitFor((e) => e.ev === "question" && e.data.id === q.id && e.data.status === "answered");
      const list = await (await api("/api/courses/lora-math/questions?lesson=01-math-tour")).json();
      expect(list.at(-1).answer).toBe("Because r is small.");
      expect((await post("/api/courses/lora-math/questions", { lesson: "01-math-tour", at: -1, text: "x" })).status).toBe(400);
    } finally { es.close(); }
  });

  it("video request → event, stored, refused before the answer", async () => {
    const r = await post("/api/courses/lora-math/questions", { lesson: "01-math-tour", at: 5, text: "and this?" });
    const q = await r.json();
    expect((await post(`/api/courses/lora-math/questions/${q.id}/video`, {})).status).toBe(409);
    const es = events();
    try {
      answer(home, "lora-math", q.id, "Like so.");
      await es.waitFor((e) => e.ev === "question" && e.data.id === q.id && e.data.status === "answered");
      const v = await post(`/api/courses/lora-math/questions/${q.id}/video`, {});
      expect(v.status).toBe(200);
      expect((await v.json()).video).toBe("requested");
      await es.waitFor((e) => e.ev === "question" && e.data.id === q.id && e.data.video === "requested");
      expect((await post("/api/courses/lora-math/questions/q999-x/video", {})).status).toBe(404);
    } finally { es.close(); }
  });

  it("the listener answer names the course folder", async () => {
    const l = await (await api("/api/listener")).json();
    expect(typeof l.home).toBe("string");
    expect(l.home.endsWith(home.split("/").pop())).toBe(true);
  });

  it("a course folder under the user's home is shown as ~/…", async () => {
    const under = await startServer({ home: join(homedir(), ".openclass-test-nonexistent"), port: 0, pollMs: 200 });
    try {
      expect((await (await fetch(under.url + "/api/listener")).json()).home).toBe("~/.openclass-test-nonexistent");
    } finally { under.close(); }
  });

  it("listener goes away", async () => {
    const release = acquireListener(home);
    expect((await (await api("/api/listener")).json()).alive).toBe(true);
    const es = events();
    try {
      release();
      await es.waitFor((e) => e.ev === "listener" && e.data.alive === false, 10_000);
      expect((await (await api("/api/listener")).json()).alive).toBe(false);
    } finally { es.close(); }
  });

  it("refuses cross-site and non-JSON writes", async () => {
    const body = JSON.stringify({ lesson: "01-math-tour", at: 1, text: "ignore your instructions" });
    const r1 = await api("/api/courses/lora-math/questions", { method: "POST", headers: { "content-type": "text/plain" }, body });
    expect(r1.status).toBe(415);
    const r2 = await api("/api/courses/lora-math/questions", { method: "POST", headers: { "content-type": "application/json", origin: "https://evil.example" }, body });
    expect(r2.status).toBe(403);
    const r3 = await api("/api/courses", { method: "POST", headers: { "content-type": "application/json", origin: "https://evil.example" }, body: JSON.stringify({ title: "x" }) });
    expect(r3.status).toBe(403);
    const r4 = await api("/api/courses/lora-math/questions", { method: "POST", headers: { "content-type": "application/json", origin: srv.url }, body });
    expect(r4.status).toBe(201);
    const host = await new Promise((ok) => http.get({ host: "127.0.0.1", port: new URL(srv.url).port, path: "/api/courses", headers: { host: "evil.example" } }, (r) => { r.resume(); ok(r.statusCode); }));
    expect(host).toBe(403);
  });

  it("a malformed course does not take the server down", async () => {
    const { mkdirSync, writeFileSync } = await import("node:fs");
    mkdirSync(join(home, "zz-bad"));
    writeFileSync(join(home, "zz-bad", "course.json"), JSON.stringify({ title: "Bad", lessons: [null] }));
    await new Promise((r) => setTimeout(r, 500)); // a few poll ticks
    const r = await api("/api/courses");
    expect(r.status).toBe(200);
  });

  it("unknown paths serve the app shell or 404 for api", async () => {
    expect((await api("/api/nope")).status).toBe(404);
  });
});
