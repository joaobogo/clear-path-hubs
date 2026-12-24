import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { clientStageLabel } from "@/lib/client-stage-labels";
import {
  AWAY_CALM_MIN_MS,
  AWAY_MAX_LINES,
  awayHeadline,
  awayMoreLabel,
  awayStageText,
  nothingNewLine,
  sendersText,
  readStamp,
  resolveSince,
  whileAwayModel,
  writeStamp,
  type AwayCandidate,
  type AwayEvent,
  type AwayMessage,
} from "../while-away";

const H = 3_600_000;
const NOW = Date.parse("2026-12-19T12:00:00Z");
const SINCE = NOW - 3 * H;
const iso = (t: number) => new Date(t).toISOString();

const cand = (id: string, over: Partial<AwayCandidate> = {}): AwayCandidate => ({
  match_id: id,
  delivered_at: iso(NOW - 10 * H),
  published: true,
  stage: "delivered",
  score: 80,
  unicorn: false,
  position: { id: "p1", title: "Senior Engineer" },
  candidate: { display_name: `Person ${id}` },
  ...over,
});

const base = {
  since: SINCE,
  dismissedAt: null,
  now: NOW,
  candidates: [] as AwayCandidate[],
  events: [] as AwayEvent[],
  messages: [] as AwayMessage[],
  roleTitles: new Map([["p1", "Senior Engineer"]]),
  stageLabel: clientStageLabel,
};

describe("whileAwayModel", () => {
  it("hides on a first visit (no recorded last visit)", () => {
    const m = whileAwayModel({ ...base, since: null, candidates: [cand("a", { delivered_at: iso(NOW - H) })] });
    expect(m.state).toBe("hidden");
  });

  it("lists candidates shared after the last visit, unicorns and best scores first", () => {
    const m = whileAwayModel({
      ...base,
      candidates: [
        cand("old"),
        cand("b", { delivered_at: iso(NOW - H), score: 88 }),
        cand("u", { delivered_at: iso(NOW - 2 * H), score: 96.4, unicorn: true }),
        cand("hidden", { delivered_at: iso(NOW - H), published: false }),
      ],
    });
    expect(m.state).toBe("changes");
    if (m.state !== "changes") return;
    expect(m.lines.map((l) => l.id)).toEqual(["c:u", "c:b"]);
    expect(m.lines[0]).toMatchObject({ score: 96, unicorn: true, text: "New on your shortlist: Person u" });
    expect(m.lines[0].link).toEqual({ to: "/client/candidates/$id", params: { id: "u" } });
    expect(m.lines[1].unicorn).toBe(false);
    expect(m.newCandidates).toBe(2);
  });

  it("a 95+ score gets the unicorn even without the flag", () => {
    const m = whileAwayModel({ ...base, candidates: [cand("x", { delivered_at: iso(NOW - H), score: 95 })] });
    expect(m.state === "changes" && m.lines[0].unicorn).toBe(true);
  });

  it("stage moves: newest per candidate, never your own, only candidates you can open, not twice", () => {
    const m = whileAwayModel({
      ...base,
      candidates: [cand("a", { stage: "interview_process" }), cand("n", { delivered_at: iso(NOW - H) }), cand("d", { stage: "not_moving_forward" })],
      events: [
        { id: 1, action: "candidate_match.stage_changed", entity_id: "a", created_at: iso(NOW - H) },
        { id: 2, action: "candidate_match.stage_changed", entity_id: "a", created_at: iso(NOW - 2 * H) },
        { id: 3, action: "client.shortlist", entity_id: "a", created_at: iso(NOW - H / 2), by_you: true },
        { id: 4, action: "candidate_match.stage_changed", entity_id: "n", created_at: iso(NOW - H) },
        { id: 5, action: "candidate_match.stage_changed", entity_id: "ghost", created_at: iso(NOW - H) },
        { id: 6, action: "candidate_match.stage_changed", entity_id: "a", created_at: iso(NOW - 5 * H) },
        { id: 7, action: "client.not_moving_forward", entity_id: "d", created_at: iso(NOW - H) },
        { id: 8, action: "client.submit_feedback", entity_id: "d", created_at: iso(NOW - H) },
      ],
    });
    expect(m.state).toBe("changes");
    if (m.state !== "changes") return;
    const stage = m.lines.filter((l) => l.kind === "stage");
    expect(stage.map((l) => l.text)).toEqual(["Person a moved to Interviewing", "Person d is not moving forward"]);
    expect(m.lines.filter((l) => l.id === "c:n")).toHaveLength(1);
  });

  it("messages from others, one line per conversation, linked to the thread", () => {
    const m = whileAwayModel({
      ...base,
      messages: [
        { id: 1, created_at: iso(NOW - H), sender_name: "Maria", conversation_id: "c1" },
        { id: 2, created_at: iso(NOW - 2 * H), sender_name: "Maria", conversation_id: "c1" },
        { id: 3, created_at: iso(NOW - H), sender_name: "You", mine: true, conversation_id: "c2" },
        { id: 4, created_at: iso(NOW - 9 * H), sender_name: "Old", conversation_id: "c3" },
        { id: 5, created_at: iso(NOW - H), sender_name: "TaaSFlow team", conversation_id: null },
      ],
    });
    expect(m.state).toBe("changes");
    if (m.state !== "changes") return;
    expect(m.lines.map((l) => [l.text, l.link.to])).toEqual([
      ["New messages from Maria", "/client/conversations/$conversationId"],
      ["New message from TaaSFlow team", "/client/conversations"],
    ]);
  });

  it("roles approved or gone live, by name, linked to the role", () => {
    const m = whileAwayModel({
      ...base,
      events: [
        { id: 1, action: "position.activated", entity_id: "p1", created_at: iso(NOW - H) },
        { id: 2, action: "position.approved", entity_id: "p1", created_at: iso(NOW - 2 * H) },
        { id: 3, action: "position.approved", entity_id: "unknown", created_at: iso(NOW - H) },
        { id: 4, action: "position.paused", entity_id: "p1", created_at: iso(NOW - H) },
      ],
    });
    expect(m.state === "changes" && m.lines.map((l) => [l.text, l.link])).toEqual([
      ["Senior Engineer is live: the search has started", { to: "/client/positions/$id", params: { id: "p1" } }],
    ]);
  });

  it("keeps every line (the card shows five, then Show all N)", () => {
    const candidates = Array.from({ length: 8 }, (_, i) => cand(`k${i}`, { delivered_at: iso(NOW - H) }));
    const m = whileAwayModel({ ...base, candidates });
    expect(m.state === "changes" && m.lines.length).toBe(8);
    expect(AWAY_MAX_LINES).toBe(5);
  });

  it("nothing new: one calm line after an hour away, nothing after a few minutes", () => {
    expect(whileAwayModel(base).state).toBe("nothing-new");
    expect(whileAwayModel({ ...base, since: NOW - AWAY_CALM_MIN_MS + 1 }).state).toBe("hidden");
    expect(nothingNewLine("3 hours ago")).toBe("Nothing new since your last visit, 3 hours ago.");
    expect(awayHeadline("3 hours ago")).toBe("Since your last visit, 3 hours ago");
  });

  it("Got it hides the card until something newer happens", () => {
    const candidates = [cand("a", { delivered_at: iso(NOW - 2 * H) })];
    const dismissed = whileAwayModel({ ...base, candidates, dismissedAt: NOW - H });
    expect(dismissed.state).toBe("hidden");
    const later = whileAwayModel({
      ...base,
      candidates: [...candidates, cand("b", { delivered_at: iso(NOW - H / 2) })],
      dismissedAt: NOW - H,
    });
    expect(later.state === "changes" && later.lines.map((l) => l.id)).toEqual(["c:b"]);
    // A Got it from before this visit does not hide the calm line.
    expect(whileAwayModel({ ...base, dismissedAt: SINCE - H }).state).toBe("nothing-new");
  });
});

describe("last visit storage", () => {
  const mem = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };
  it("reads and writes stamps, tolerating junk and broken storage", () => {
    const s = mem();
    expect(readStamp(s, "k")).toBeNull();
    expect(writeStamp(s, "k", 1234.6)).toBe(true);
    expect(readStamp(s, "k")).toBe(1235);
    s.setItem("bad", "nope");
    expect(readStamp(s, "bad")).toBeNull();
    const broken = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
    expect(readStamp(broken, "k")).toBeNull();
    expect(writeStamp(broken, "k", 1)).toBe(false);
    expect(readStamp(null, "k")).toBeNull();
  });
  it("resolveSince: session baseline, then this user's last visit, then the workspace's older record", () => {
    expect(resolveSince({ sessionBaseline: 5, lastVisit: 7, legacyOrgLastSeen: 9, now: 100 })).toBe(5);
    expect(resolveSince({ sessionBaseline: null, lastVisit: 7, legacyOrgLastSeen: 9, now: 100 })).toBe(7);
    expect(resolveSince({ sessionBaseline: null, lastVisit: null, legacyOrgLastSeen: 9, now: 100 })).toBe(9);
    expect(resolveSince({ sessionBaseline: null, lastVisit: null, legacyOrgLastSeen: null, now: 100 })).toBeNull();
    expect(resolveSince({ sessionBaseline: null, lastVisit: 500, legacyOrgLastSeen: null, now: 100 })).toBeNull();
  });
});

describe("WhileAwayCard", () => {
  it("renders the eyebrow, five linked lines, Show all 7 and Got it, with no orb", async () => {
    const { WhileAwayCard } = await import("../while-away-card");
    const { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } = await import(
      "@tanstack/react-router"
    );
    const router = createRouter({ routeTree: createRootRoute(), history: createMemoryHistory() });
    const candidates = Array.from({ length: 7 }, (_, i) =>
      cand(`k${i}`, { delivered_at: iso(NOW - H), score: i === 0 ? 97 : 70, unicorn: i === 0 }),
    );
    const model = whileAwayModel({ ...base, candidates });
    const html = renderToStaticMarkup(
      <RouterContextProvider router={router}>
        <WhileAwayCard model={model} onDismiss={() => {}} revealSince={SINCE} />
      </RouterContextProvider>,
    );
    expect(html).toContain("While you were away");
    expect(html).toContain("mc-eyebrow");
    expect(html).toContain("mc-card");
    expect((html.match(/data-away-kind=/g) ?? []).length).toBe(5);
    expect(html).toContain("Show all 7");
    expect(html).not.toContain("See all activity");
    expect(html).toContain("Got it");
    expect(html).toContain("🦄");
    expect(html).toContain('href="/client/candidates/k0"');
    expect(html).not.toContain("mc-orb");
  });
  it("the calm line, and nothing at all when hidden", async () => {
    const { WhileAwayCard } = await import("../while-away-card");
    const now = Date.now();
    const calm = renderToStaticMarkup(
      <WhileAwayCard model={whileAwayModel({ ...base, now, since: now - 3 * H })} onDismiss={() => {}} />,
    );
    expect(calm).toContain("Nothing new since your last visit, 3 hours ago.");
    const none = renderToStaticMarkup(
      <WhileAwayCard model={whileAwayModel({ ...base, since: null })} onDismiss={() => {}} />,
    );
    expect(none).toBe("");
  });
  it("the Overview places it after the waiting strip, inside the staged reveal", () => {
    const home = readFileSync("src/components/client/mission/mission-control-home.tsx", "utf8");
    expect(home.indexOf("<WhileAwayCard")).toBeGreaterThan(home.indexOf("<WaitingStrip "));
    expect(home.indexOf("<WhileAwayCard")).toBeLessThan(home.indexOf('aria-labelledby="mission-roles-heading"'));
    expect(home).toMatch(/\[heroShown, stripShown, awayShown, rolesShown, activityShown\]/);
  });
});

describe("wave 5 live QA · While you were away", () => {
  it("only candidates still at the shortlist / review stage are new on your shortlist", () => {
    const m = whileAwayModel({
      ...base,
      since: NOW - 30 * 24 * H,
      candidates: [
        cand("d", { delivered_at: iso(NOW - 2 * H), stage: "delivered" }),
        cand("s", { delivered_at: iso(NOW - 3 * H), stage: "shortlisted" }),
        cand("h", { delivered_at: iso(NOW - 20 * 24 * H), stage: "hired", score: 98 }),
        cand("o", { delivered_at: iso(NOW - 10 * 24 * H), stage: "offer", score: 93 }),
        cand("i", { delivered_at: iso(NOW - 10 * 24 * H), stage: "interview_process" }),
      ],
      events: [{ id: 1, action: "client.offer", entity_id: "o", created_at: iso(NOW - 5 * 24 * H) }],
    });
    expect(m.state).toBe("changes");
    if (m.state !== "changes") return;
    const fresh = m.lines.filter((l) => l.kind === "candidate");
    expect(fresh.map((l) => l.id).sort()).toEqual(["c:d", "c:s"]);
    expect(m.newCandidates).toBe(2);
    expect(m.lines.some((l) => /New on your shortlist: Person (h|o|i)/.test(l.text))).toBe(false);
    const stage = m.lines.filter((l) => l.kind === "stage").map((l) => l.text);
    expect(stage).toEqual(["Person o moved to Offer", "Person h was hired", "Person i moved to Interviewing"]);
    // Each candidate once.
    expect(new Set(m.lines.map((l) => l.id)).size).toBe(m.lines.length);
  });

  it("stage sentences", () => {
    expect(awayStageText("Ana", "hired", "Hired")).toBe("Ana was hired");
    expect(awayStageText("Ana", "not_moving_forward", "Not moving forward")).toBe("Ana is not moving forward");
    expect(awayStageText("Ana", "withdrawn", "Withdrew")).toBe("Ana withdrew");
    expect(awayStageText("Ana", "offer", "Offer")).toBe("Ana moved to Offer");
  });

  it("every message line names its sender; a thread with no sender on record has no line", () => {
    const m = whileAwayModel({
      ...base,
      messages: [
        { id: 1, created_at: iso(NOW - H), sender_name: "Maria", conversation_id: "c1" },
        { id: 2, created_at: iso(NOW - H), sender_name: "João", conversation_id: "c1" },
        { id: 3, created_at: iso(NOW - H), sender_name: null, conversation_id: "c2" },
        { id: 4, created_at: iso(NOW - H), sender_name: "  ", conversation_id: "c2" },
        { id: 5, created_at: iso(NOW - H), sender_name: "A", conversation_id: "c3" },
        { id: 6, created_at: iso(NOW - H), sender_name: "B", conversation_id: "c3" },
        { id: 7, created_at: iso(NOW - H), sender_name: "C", conversation_id: "c3" },
      ],
    });
    expect(m.state === "changes" && m.lines.map((l) => l.text).sort()).toEqual([
      "New messages from A, B and 1 other",
      "New messages from Maria and João",
    ]);
    expect(sendersText(["A", "B", "C", "D"])).toBe("A, B and 2 others");
  });

  it("the expand control says what it does, not a page it does not open", () => {
    expect(awayMoreLabel(9, false)).toBe("Show all 9");
    expect(awayMoreLabel(9, true)).toBe("Show fewer");
  });
});
