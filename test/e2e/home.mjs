import { tmpdir } from "node:os";
import { join } from "node:path";
export const E2E_HOME = join(tmpdir(), "openclass-e2e-home");
