import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// QA 18 Dec round 3: the job-description read took 10-11 s, mostly model
// "thinking". The read asks with thinking off first and, if the gateway refuses
// that setting (400), asks once more without it, so a read never breaks.
const src = readFileSync("src/routes/api/public/jd-requirements.ts", "utf8");

describe("job-description read speed", () => {
  it("asks with thinking off", () => {
    expect(src).toMatch(/reasoning_effort: "none"/);
    expect(src).toMatch(/let res = await send\(true\);/);
  });
  it("falls back without the setting when the gateway refuses it", () => {
    expect(src).toMatch(/if \(res\.status === 400\) res = await send\(false\);/);
  });
});
