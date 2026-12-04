import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// candidate_notes.revision_group_id is NOT NULL with no database default, so an
// insert that leaves it out fails ("Something went wrong. Nothing was changed.").
// Every insert into candidate_notes in application code must set it.

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "__tests__" || name === "node_modules") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(name) && !name.endsWith(".d.ts") && name !== "types.ts") out.push(p);
  }
  return out;
}

function insertBodies(src: string): string[] {
  const bodies: string[] = [];
  const re = /from\(\s*"candidate_notes"\s*\)\s*\.insert\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    let i = m.index + m[0].length;
    let depth = 1;
    const start = i;
    while (i < src.length && depth > 0) {
      if (src[i] === "(") depth++;
      else if (src[i] === ")") depth--;
      i++;
    }
    bodies.push(src.slice(start, i - 1));
  }
  return bodies;
}

describe("candidate_notes inserts", () => {
  const files = walk(join(__dirname, "..", "..")).filter((f) => !f.includes("qa-seed"));
  const inserts = files.flatMap((f) =>
    insertBodies(readFileSync(f, "utf8")).map((body) => ({ file: f, body })),
  );

  it("finds the known insert sites", () => {
    expect(inserts.length).toBeGreaterThanOrEqual(4);
  });

  it("every insert sets revision_group_id", () => {
    const missing = inserts.filter((i) => !i.body.includes("revision_group_id")).map((i) => i.file);
    expect(missing).toEqual([]);
  });
});
