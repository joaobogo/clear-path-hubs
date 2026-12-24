/**
 * Wave 5 live re-test · "While you were away" dated stage lines wrongly
 * (Northwind demo, "Senior Full-Stack Engineer"):
 *   "Helena Carvalho was hired — 31 Jul"      (her shared date; hired 20 Aug)
 *   "Tomás Ferreira moved to Offer — 4 Sep"   (a later event; Offer 14 Aug)
 *   "Mariana Lopes moved to Offer — 4 Sep"    (Offer 27 Aug)
 *   "Rui Almeida moved to Interviewing — 10 Aug" (his shared date; 20 Aug)
 *
 * A stage line is now dated by the first recorded move into the stage shown
 * (the moment the Radar replay plays), and only listed when that move came
 * after the last visit. The stage history and audit rows below are the
 * production rows for those four candidates.
 */
import { describe, expect, it } from "vitest";
import { clientStageLabel } from "@/lib/client-stage-labels";
import { stageReachedAt, type StageMove } from "@/lib/client/stage-entry";
import { buildReplayTimeline } from "@/lib/client/radar-replay";
import { whileAwayModel, type AwayCandidate, type AwayEvent } from "../while-away";

const HELENA = "cfb86b61";
const TOMAS = "3a7e1eb5";
const MARIANA = "1d273418";
const RUI = "f7386e7a";

const h = (to: string, at: string): StageMove => ({ to_stage: to, created_at: at });

/** candidate_stage_history, as stored (oldest first; same-instant bursts kept). */
const HISTORY: Record<string, StageMove[]> = {
  [HELENA]: [
    h("new", "2026-07-30 11:26:00+00"),
    h("delivered", "2026-07-31 10:19:00+00"),
    h("shortlisted", "2026-07-31 11:00:00+00"),
    h("interview_process", "2026-07-31 12:17:00+00"),
    h("shortlisted", "2026-08-05 13:46:00+00"),
    h("interview_process", "2026-08-07 14:39:00+00"),
    h("shortlisted", "2026-08-12 15:20:00+00"),
    h("interview_process", "2026-08-19 11:37:00+00"),
    h("offer", "2026-08-20 12:06:00+00"),
    h("hired", "2026-08-20 12:06:00+00"),
  ],
  [TOMAS]: [
    h("delivered", "2026-08-04 10:37:00+00"),
    h("shortlisted", "2026-08-05 11:06:00+00"),
    h("interview_process", "2026-08-06 12:59:00+00"),
    h("offer", "2026-08-14 15:26:00+00"),
    h("hired", "2026-09-04 01:02:04.418201+00"),
  ],
  [MARIANA]: [
    h("delivered", "2026-08-07 10:20:00+00"),
    h("shortlisted", "2026-08-07 11:37:00+00"),
    h("interview_process", "2026-08-10 12:06:00+00"),
    h("offer", "2026-08-27 16:46:12.175537+00"),
    h("hired", "2026-09-04 01:02:07.08121+00"),
  ],
  [RUI]: [
    h("delivered", "2026-08-10 10:59:00+00"),
    h("shortlisted", "2026-08-11 11:40:00+00"),
    h("interview_process", "2026-08-20 12:57:00+00"),
    h("shortlisted", "2026-08-26 05:10:09.547866+00"),
    h("interview_process", "2026-08-26 05:10:12.372155+00"),
  ],
};

/** The stage the client sees today (Tomás and Mariana: hired without a confirmed hire = Offer). */
const LANE: Record<string, string> = {
  [HELENA]: "hired",
  [TOMAS]: "offer",
  [MARIANA]: "offer",
  [RUI]: "interview_process",
};

const candidate = (id: string, name: string, delivered: string): AwayCandidate => ({
  match_id: id,
  delivered_at: delivered,
  published: true,
  stage: LANE[id],
  score: 80,
  position: { id: "ee6d2a82", title: "Senior Full-Stack Engineer" },
  candidate: { display_name: name },
});

const CANDIDATES = [
  candidate(HELENA, "Helena Carvalho", "2026-07-31 10:19:00+00"),
  candidate(TOMAS, "Tomás Ferreira", "2026-08-04 10:37:00+00"),
  candidate(MARIANA, "Mariana Lopes", "2026-08-07 10:20:00+00"),
  candidate(RUI, "Rui Almeida", "2026-08-10 10:59:00+00"),
];

/** audit_events for these candidates (made by Deep Search Radar / a teammate). */
const EVENTS: AwayEvent[] = [
  { id: 1, action: "candidate_match.stage_changed", created_at: "2026-09-04 01:02:08.114431+00", entity_id: MARIANA },
  { id: 2, action: "candidate_match.stage_changed", created_at: "2026-09-04 01:02:05.617611+00", entity_id: TOMAS },
  { id: 3, action: "candidate_match.stage_changed", created_at: "2026-08-27 16:46:13.15527+00", entity_id: MARIANA },
  { id: 4, action: "client.request_interview", created_at: "2026-08-20 12:57:00+00", entity_id: RUI },
  { id: 5, action: "client.request_interview", created_at: "2026-08-20 12:06:00+00", entity_id: HELENA },
];

const STAGE_ENTERED = Object.fromEntries(
  Object.entries(HISTORY).map(([id, moves]) => [id, stageReachedAt(moves, LANE[id])!]),
);

const model = (since: string, stageEntered: Record<string, string> | null = STAGE_ENTERED) =>
  whileAwayModel({
    since: Date.parse(since),
    dismissedAt: null,
    now: Date.parse("2026-12-24T09:00:00Z"),
    candidates: CANDIDATES,
    events: EVENTS,
    messages: [],
    roleTitles: new Map(),
    stageLabel: clientStageLabel,
    stageEntered,
  });

const byText = (m: ReturnType<typeof model>) => Object.fromEntries(m.lines.map((l) => [l.text.split(" ").slice(0, 2).join(" "), l]));

describe("stageReachedAt", () => {
  it("is the first recorded move into today's stage", () => {
    expect(STAGE_ENTERED[HELENA]).toBe("2026-08-20 12:06:00+00");
    expect(STAGE_ENTERED[TOMAS]).toBe("2026-08-14 15:26:00+00");
    expect(STAGE_ENTERED[MARIANA]).toBe("2026-08-27 16:46:12.175537+00");
    expect(STAGE_ENTERED[RUI]).toBe("2026-08-20 12:57:00+00");
  });
  it("is null when no move into that stage was recorded", () => {
    expect(stageReachedAt(HISTORY[RUI], "offer")).toBeNull();
    expect(stageReachedAt([], "hired")).toBeNull();
    expect(stageReachedAt(HISTORY[RUI], null)).toBeNull();
  });
  it("agrees with the Radar replay's date for the same move", () => {
    const events = buildReplayTimeline({
      position: {},
      candidates: CANDIDATES.map((c) => ({ matchId: c.match_id, name: c.candidate.display_name, score: 80, stage: c.stage })),
      stages: Object.entries(HISTORY).flatMap(([id, moves]) =>
        moves.map((m) => ({ matchId: id, toStage: String(m.to_stage), at: m.created_at })),
      ),
    });
    const kind: Record<string, string> = { hired: "hired", offer: "offer", interview_process: "interview" };
    for (const c of CANDIDATES) {
      const ev = events.find((e) => e.key === `${kind[c.stage!]}:${c.match_id}`);
      expect(ev?.atMs, c.candidate.display_name).toBe(Date.parse(STAGE_ENTERED[c.match_id]));
    }
  });
});

describe("While you were away · stage lines (live re-test)", () => {
  it("dates each line by the move into the stage shown", () => {
    const lines = byText(model("2026-07-30T00:00:00Z"));
    expect(lines["Helena Carvalho"].text).toBe("Helena Carvalho was hired");
    expect(lines["Helena Carvalho"].at).toBe("2026-08-20 12:06:00+00");
    expect(lines["Tomás Ferreira"].text).toBe("Tomás Ferreira moved to Offer");
    expect(lines["Tomás Ferreira"].at).toBe("2026-08-14 15:26:00+00");
    expect(lines["Mariana Lopes"].at).toBe("2026-08-27 16:46:12.175537+00");
    expect(lines["Rui Almeida"].at).toBe("2026-08-20 12:57:00+00");
  });
  it("leaves out a move into today's stage that happened before the last visit", () => {
    const m = model("2026-08-25T00:00:00Z");
    // Only Mariana moved into her current stage (Offer, 27 Aug) after 25 Aug;
    // Tomás's 4 Sep event is a later record, not his move into Offer.
    expect(m.lines.map((l) => l.text)).toEqual(["Mariana Lopes moved to Offer"]);
    expect(m.lines[0].at).toBe("2026-08-27 16:46:12.175537+00");
  });
  it("with no recorded move, the line shows no date rather than a wrong one", () => {
    const lines = byText(model("2026-07-30T00:00:00Z", null));
    expect(lines["Helena Carvalho"].at).toBeNull();
    expect(lines["Tomás Ferreira"].at).toBeNull();
    for (const l of Object.values(lines)) expect(l.at).not.toBe("2026-09-04 01:02:05.617611+00");
  });
});
