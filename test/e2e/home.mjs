import { rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
export const E2E_HOME = join(tmpdir(), "openclass-e2e-home");

/** A listening agent, as `openclass next` leaves it between questions (alive for 3 minutes): the Ask panel then shows its form. */
export const connect = () => writeFileSync(join(E2E_HOME, ".listener.json"), JSON.stringify({ pid: process.pid, beat: Date.now(), waiting: false }));
export const disconnect = () => rmSync(join(E2E_HOME, ".listener.json"), { force: true });
