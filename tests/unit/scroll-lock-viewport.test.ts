/**
 * Review 18 Dec (High): opening the user menu or a select scrolled the whole
 * app away. Radix locks scroll with `overflow: hidden` on <body>; with
 * `overflow-x: clip` on <html> that made <body> its own scroll container, so
 * the sticky sidebar and top bar stopped sticking and the menu opened
 * off-screen. The lock must sit on <html> (the viewport) instead.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const css = readFileSync(join(process.cwd(), "src/styles.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

function block(selector: string): string | null {
  const at = css.indexOf(`${selector} {`);
  if (at === -1) return null;
  return css.slice(at, css.indexOf("}", at));
}

describe("scroll lock keeps the page in place", () => {
  it("locks the viewport through <html> while a menu or dialog is open", () => {
    expect(block("html:has(> body[data-scroll-locked])")).toMatch(/overflow:\s*hidden\s*!important/);
  });

  it("leaves <body> unclipped so sticky bars keep sticking", () => {
    expect(block("html:has(> body[data-scroll-locked]) > body[data-scroll-locked]")).toMatch(
      /overflow:\s*visible\s*!important/,
    );
  });

  it("does not add Radix's scrollbar make-up where the gutter is already kept", () => {
    expect(block("html:has([data-workspace-role]) > body[data-scroll-locked]")).toMatch(
      /margin-right:\s*0\s*!important/,
    );
  });

  it("the rules are outside @layer, so they beat Radix's injected style", () => {
    const layerStart = css.indexOf("@layer base {");
    const lockAt = css.indexOf("html:has(> body[data-scroll-locked])");
    expect(lockAt).toBeGreaterThan(-1);
    // The base layer closes before the lock rules start.
    let depth = 0;
    let end = -1;
    for (let i = layerStart + "@layer base ".length; i < css.length; i++) {
      if (css[i] === "{") depth++;
      if (css[i] === "}") depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
    expect(lockAt).toBeGreaterThan(end);
  });
});
