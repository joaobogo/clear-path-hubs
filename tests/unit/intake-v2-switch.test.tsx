import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<object>()),
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => <a href={String(to)}>{children}</a>,
}));
import { ActivationGate } from "@/components/client/mission/activation-gate";
import { RadarGuide } from "@/components/client/mission/radar-guide";

const read = (p: string) => readFileSync(p, "utf8");

/** The body of a top-level `const name = (...) => {...};` arrow, by brace matching. */
function arrowBody(src: string, name: string): string {
  const start = src.indexOf(`const ${name} = `);
  expect(start, name).toBeGreaterThan(-1);
  const open = src.indexOf("{", src.indexOf("=>", start));
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}" && --depth === 0) return src.slice(open, i + 1);
  }
  throw new Error("unbalanced");
}

describe("Phase 5 · same payloads, same rules", () => {
  const intake = read("src/routes/intake.tsx");
  it("the public intake payload and submit never read the new look", () => {
    expect(arrowBody(intake, "buildSubmitPayload")).not.toMatch(/activationLook|lookParam|DEPLOY_LABEL/);
    expect(arrowBody(intake, "submit")).not.toMatch(/activationLook|lookParam/);
  });
  it("the gate only wraps the page for signed-out visitors with the look on", () => {
    expect(intake).toMatch(/return activationLook && !authed \? <ActivationGate>\{page\}<\/ActivationGate> : page;/);
    expect(intake).toMatch(/setActivationLook\(activationLookOn\(window\.location\.hostname, lookParam\)\)/);
    // The pay button keeps its words: payment wording is never restyled away.
    expect(intake).toContain('"Submit the role and pay"');
  });
  it("the wizard's saves and submit do not depend on the Radar guide", () => {
    const wiz = read("src/components/positions/PositionEditWizard.tsx");
    const uses = wiz.split("\n").filter((l) => l.includes("radarGuide"));
    // prop, its doc, the default, the guide and the button label, plus the
    // presentation-only surface marker and title size (QA 17 Dec), and the
    // in-place summary (test report 18 Dec), whose saves run the same
    // saveMutation as the Save button: nothing else.
    for (const l of uses)
      expect(l).toMatch(
        /radarGuide(\?: boolean| = false,| && \(| \? DEPLOY_LABEL| \? "wizard" : undefined\}|$| && audience === "client";$)/,
      );
    expect(uses.length).toBe(7);
    expect(wiz).toContain("await saveMutation.mutateAsync({ form: next, quiet: true });");
  });
  it("the new-role page calls the same create with the same input either way", () => {
    const page = read("src/routes/_authenticated/client.positions.new.tsx");
    // One start path for both looks: both buttons and Enter go through startRole.
    expect(page.match(/void startRole\(\)/g)?.length).toBe(4);
    expect(page.match(/create\.mutate\(/g)?.length).toBe(2);
    expect(page).toMatch(/if \(experienceV2\) \{/);
  });
  it("the edit route passes the switch, nothing else", () => {
    const edit = read("src/routes/_authenticated/client.positions.$id_.edit.tsx");
    expect(edit).toMatch(/radarGuide=\{experienceV2\}/);
  });
});

describe("Phase 5 · views", () => {
  it("activation shows the orb button, headline and sign-in, and hides the form until clicked", () => {
    const html = renderToStaticMarkup(
      <ActivationGate>
        <form data-testid="intake-form" />
      </ActivationGate>,
    );
    expect(html).toContain("Activate the future of recruitment.");
    expect(html).toMatch(/<button[^>]*aria-label="Activate"/);
    expect(html).toContain('href="/login"');
    expect(html).not.toContain("intake-form");
  });
  it("opened, it shows today's form untouched below the Radar intro", () => {
    const html = renderToStaticMarkup(
      <ActivationGate initiallyOpen>
        <form data-testid="intake-form" />
      </ActivationGate>,
    );
    expect(html).toContain('<form data-testid="intake-form"></form>');
    expect(html).toContain("activation-intro");
  });
  it("Radar guide shows the sentence and one dot per step", () => {
    const html = renderToStaticMarkup(<RadarGuide line="Hello." step={2} total={3} stepLabel="What we read" />);
    expect(html).toContain("Hello.");
    expect(html.match(/<li data-state="/g)?.length).toBe(3);
    expect(html).toContain('data-state="done"');
    expect(html).toContain('data-state="current"');
    expect(html).toContain('aria-label="Step 2 of 3"');
  });
  it("Radar guide hides the dots before steps start", () => {
    expect(renderToStaticMarkup(<RadarGuide line="Hi" step={1} total={0} />)).not.toContain("mc-step-dots");
  });
});
