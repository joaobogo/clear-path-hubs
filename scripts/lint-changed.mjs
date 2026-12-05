#!/usr/bin/env node
// Lints only the files changed since a base commit, with every rule on.
//
// The repository has thousands of existing formatting findings (Lovable writes
// code in its own format), so `eslint .` can never pass. Linting what a change
// touches keeps every new or edited file to the full rule set and cleans old
// files as they are edited.
//
// Usage: node scripts/lint-changed.mjs <base-sha>
//   With no base, or a base git cannot find, compares with the previous commit.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();

let base = process.argv[2] ?? "";
const known = (sha) => {
  if (!sha || /^0+$/.test(sha)) return false;
  try {
    git("cat-file", "-e", `${sha}^{commit}`);
    return true;
  } catch {
    return false;
  }
};
if (!known(base)) {
  console.log(`Base "${base || "(none)"}" not available; comparing with the previous commit.`);
  base = "HEAD~1";
}

const files = git("diff", "--name-only", "--diff-filter=d", `${base}...HEAD`)
  .split("\n")
  .filter((f) => /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(f) && existsSync(f));

if (files.length === 0) {
  console.log(`No lintable files changed since ${base}.`);
  process.exit(0);
}

console.log(`Linting ${files.length} changed file(s) since ${base}:`);
for (const f of files) console.log(`  ${f}`);
const r = spawnSync("npx", ["eslint", "--no-warn-ignored", "--max-warnings=-1", ...files], {
  stdio: "inherit",
});
process.exit(r.status ?? 1);
