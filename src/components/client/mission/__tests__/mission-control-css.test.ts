/**
 * src/styles/mission-control.css must not reach outside the client area
 * (build spec v2, rule 4 and section 3.2), and reduced motion must leave only
 * final states (Appendix E: reduced-motion).
 *
 * Every style rule's selectors start at .tf-mc (or `:root .tf-mc`, used to
 * out-rank the light client theme). The only unscoped blocks allowed are
 * @font-face (a font is only downloaded when an element uses it, and the
 * family names are private to this file) and @keyframes.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const css = readFileSync(join(process.cwd(), "src/styles/mission-control.css"), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);

/** Top-level and @media-nested rule preludes, with the at-rule they sit in. */
function rules(source: string): Array<{ prelude: string; within: string | null }> {
  const out: Array<{ prelude: string; within: string | null }> = [];
  let depth = 0;
  let buf = "";
  const stack: string[] = [];
  for (const ch of source) {
    if (ch === "{") {
      const prelude = buf.trim();
      const parent = stack.at(-1) ?? null;
      if (!prelude.startsWith("@") && !(parent && parent.startsWith("@keyframes"))) {
        out.push({ prelude, within: parent });
      }
      stack.push(prelude);
      depth++;
      buf = "";
    } else if (ch === "}") {
      stack.pop();
      depth--;
      buf = "";
    } else if (ch === ";") {
      buf = "";
    } else {
      buf += ch;
    }
  }
  expect(depth).toBe(0);
  return out;
}

/** Splits a selector list on commas outside parentheses. */
function selectors(prelude: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of prelude) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out.filter(Boolean);
}

describe("mission-control.css", () => {
  it("scopes every selector under .tf-mc", () => {
    const offenders: string[] = [];
    for (const r of rules(css)) {
      if (r.within?.startsWith("@font-face")) continue;
      for (const sel of selectors(r.prelude)) {
        if (!/^(:root )?\.tf-mc\b/.test(sel)) offenders.push(sel);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("only declares private font family names", () => {
    const families = [...css.matchAll(/@font-face\s*\{[^}]*font-family:\s*"([^"]+)"/g)].map((m) => m[1]);
    expect(families.length).toBeGreaterThan(0);
    expect(new Set(families)).toEqual(new Set(["TF Mission Space Grotesk", "TF Mission Inter"]));
  });

  it("self-hosts its fonts", () => {
    const urls = [...css.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]);
    expect(urls.length).toBeGreaterThan(0);
    for (const u of urls) expect(u).toMatch(/^\/fonts\/mission-control\/[\w-]+\.woff2$/);
  });

  it("turns every animation and transition off under reduced motion", () => {
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.tf-mc \*, \.tf-mc \*::before, \.tf-mc \*::after \{\s*animation: none !important;\s*transition: none !important;/,
    );
  });

  it("only animates transform and opacity (no layout shift)", () => {
    const frames = [...css.matchAll(/@keyframes [\w-]+\s*\{([\s\S]*?)\}\s*\}/g)].map((m) => m[1]);
    expect(frames.length).toBeGreaterThan(0);
    for (const f of frames) {
      const props = [...f.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]);
      // stroke-dashoffset (the launch beams' moving dashes) only repaints an
      // SVG stroke; like transform and opacity it never moves layout.
      for (const p of props) expect(["transform", "opacity", "stroke-dashoffset"]).toContain(p);
    }
  });

  it("pauses motion in hidden tabs and only runs it when data-motion is on", () => {
    expect(css).toMatch(/\.tf-mc\[data-motion="paused"\] \*[\s\S]*animation-play-state: paused !important/);
    for (const m of css.matchAll(/animation:\s*mc-/g)) {
      const before = css.slice(0, m.index);
      const prelude = before.slice(before.lastIndexOf("}") + 1);
      expect(prelude).toMatch(/\.tf-mc\[data-motion="on"\]/);
    }
  });

  it("is the light theme: never enables the .dark variant", () => {
    expect(css).not.toMatch(/\.dark\b/);
    const scope = readFileSync(
      join(process.cwd(), "src/components/client/mission/mission-control-scope.tsx"),
      "utf8",
    );
    expect(scope).toMatch(/className="tf-mc"/);
    expect(scope).not.toMatch(/className="[^"]*\bdark\b/);
  });

  it("orb motion also waits for the orb to be on screen", () => {
    for (const m of css.matchAll(/^.*\.mc-orb.*\{[^}]*animation:\s*mc-/gm)) {
      expect(m[0]).toMatch(/\[data-visible="true"\]/);
    }
  });

  it("is imported last, after every other stylesheet", () => {
    const main = readFileSync(join(process.cwd(), "src/styles.css"), "utf8");
    const imports = [...main.matchAll(/@import "([^"]+)";/g)].map((m) => m[1]);
    expect(imports.at(-1)).toBe("./styles/mission-control.css");
  });
});
