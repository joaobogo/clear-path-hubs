import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { usePortalSkin } from "@/components/ui/portal-skin";
import { MissionControlScope } from "../mission-control-scope";
import { RADAR_PORTAL_SKIN, RadarPortalSkin } from "../radar-portal-skin";

function Probe() {
  return (
    <i
      data-dialog={usePortalSkin("dialog") ?? "none"}
      data-title={usePortalSkin("title") ?? "none"}
      data-menu={usePortalSkin("menu") ?? "none"}
    />
  );
}

describe("Radar look for portalled dialogs and menus", () => {
  it("is off without a provider (switch off: nothing changes)", () => {
    const html = renderToStaticMarkup(<Probe />);
    expect(html).toContain('data-dialog="none"');
    expect(html).toContain('data-menu="none"');
  });

  it("dialogs and menus carry the .tf-mc scope themselves", () => {
    const html = renderToStaticMarkup(
      <RadarPortalSkin>
        <Probe />
      </RadarPortalSkin>,
    );
    expect(html).toContain(`data-dialog="${RADAR_PORTAL_SKIN.dialog}"`);
    expect(html).toContain(`data-menu="${RADAR_PORTAL_SKIN.menu}"`);
    expect(RADAR_PORTAL_SKIN.dialog.split(" ")).toContain("tf-mc");
    expect(RADAR_PORTAL_SKIN.menu.split(" ")).toContain("tf-mc");
  });

  it("everything inside MissionControlScope gets the skin", () => {
    const html = renderToStaticMarkup(
      <MissionControlScope>
        <Probe />
      </MissionControlScope>,
    );
    expect(html).toContain(`data-title="${RADAR_PORTAL_SKIN.title}"`);
  });
});
