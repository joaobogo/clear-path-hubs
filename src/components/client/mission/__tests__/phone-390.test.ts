/**
 * Wave 5 · phone 390: the phone pass over the client app keeps its promises.
 * Static reads of the CSS and the shell, so a later restyle cannot quietly
 * bring back iOS input zoom, a bell panel wider than the phone, a centred
 * dialog, a cut-off deploy-bar line or a 28px drawer close button.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const mc = read("src/styles/mission-control.css");
const block = mc.slice(mc.indexOf("/* wave 5 · phone 390"));
const shell = read("src/components/workspace/workspace-shell.tsx");

describe("wave 5 · phone 390", () => {
  it("has one labelled block in mission-control.css", () => {
    expect(mc.split("/* wave 5 · phone 390").length).toBe(2);
    expect(block).toContain("@media (max-width: 639.98px)");
  });

  it("keeps fields at 16px so iOS does not zoom", () => {
    expect(block).toMatch(/\.tf-mc \.mc-input,[\s\S]*?\{ font-size: 16px; \}/);
  });

  it("caps the bell panel to the phone's width", () => {
    expect(block).toContain(".tf-mc.mc-bell-panel { width: calc(100vw - 16px); max-width: 26rem; }");
  });

  it("turns dialogs into bottom sheets, but not the search palette", () => {
    expect(block).toContain(".tf-mc.mc-portal--dialog:not(.overflow-hidden.p-0)");
    expect(block).toMatch(/bottom: 0;[\s\S]*?env\(safe-area-inset-bottom/);
  });

  it("gives the deploy bar's status line its own row and the safe area", () => {
    expect(block).toContain(".tf-mc .mc-deploy-bar__status { flex: 1 1 100%;");
    expect(block).toMatch(/\.tf-mc \.mc-deploy-bar \{[\s\S]*?safe-area-inset-bottom/);
  });

  it("gives menu rows and section tabs a 44px height", () => {
    expect(block).toContain(".tf-mc.mc-portal--menu :is([role=\"option\"], [role^=\"menuitem\"]) { min-height: 44px; }");
    expect(block).toContain(".tf-mc [data-section-tabs] > nav > a { min-height: 44px; }");
  });

  it("makes the phone drawer a real modal with a 44px close button", () => {
    expect(shell).toContain('data-shell-drawer=""');
    expect(shell).toMatch(/ref=\{drawerCloseRef\}[\s\S]*?h-11 w-11/);
    expect(shell).toContain('if (e.key === "Escape") setMobileOpen(false);');
    expect(read("src/styles/app-frame.css")).toContain("[data-shell-drawer] nav a { min-height: 44px; }");
  });

  it("lets client-mobile.css reach dialogs (they carry data-slot now)", () => {
    expect(read("src/components/ui/dialog.tsx")).toContain('data-slot="dialog-content"');
    expect(read("src/components/ui/alert-dialog.tsx")).toContain('data-slot="dialog-content"');
    expect(read("src/components/ui/sheet.tsx")).toContain('data-slot="sheet-content"');
  });
});
