// A fresh home for the e2e run (wiped on start), served on 3399. Tests find it at E2E_HOME.
import { rmSync } from "node:fs";
import { E2E_HOME } from "./home.mjs";
rmSync(E2E_HOME, { recursive: true, force: true });
process.env.OPENCLASS_HOME = E2E_HOME;
const { homeDir } = await import("../../core/home.mjs");
const { startServer } = await import("../../server/server.mjs");
const { url } = await startServer({ home: homeDir(), port: 3399, pollMs: 300 });
console.log(`e2e server ${url}`);
