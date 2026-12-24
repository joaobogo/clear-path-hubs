import { useEffect, useMemo, useRef, useState } from "react";
import { History, Pause, Play, SkipForward, X } from "lucide-react";
import {
  REPLAY_LABELS,
  blipPosition,
  formatReplayDay,
  formatReplayMoment,
  formatReplayStamp,
  playbackDuration,
  playbackOffsets,
  realTimeAt,
  replayAvailability,
  shownAt,
  type ReplayEvent,
} from "@/lib/client/radar-replay";
import { RadarDisc } from "./radar-scan";

/**
 * Rim spots for the six replay labels, clockwise from the top (at
 * REPLAY_LABEL_ANGLES, where each label's blips light).
 */
const LABEL_SPOTS: Array<{ top: string; left: string }> = [
  { top: "4%", left: "50%" },
  { top: "24%", left: "92%" },
  { top: "76%", left: "92%" },
  { top: "96%", left: "50%" },
  { top: "76%", left: "8%" },
  { top: "24%", left: "8%" },
];

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/**
 * The Replay control for the Radar card header. Hidden when the role has no
 * recorded history at all; a plain note when it has too little to replay.
 */
export function RadarReplayControl(props: {
  events: ReplayEvent[] | null | undefined;
  open: boolean;
  onOpen: () => void;
}) {
  if (!props.events) return null;
  const availability = replayAvailability(props.events);
  if (availability === "none") return null;
  if (availability === "too_little") {
    return (
      <span className="mc-replay-note text-xs" data-testid="radar-replay-unavailable">
        Not enough history yet
      </span>
    );
  }
  return (
    <button
      type="button"
      className="mc-replay-btn"
      onClick={props.onOpen}
      aria-expanded={props.open}
      aria-controls="radar-replay"
      data-testid="radar-replay-open"
    >
      <History className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Replay</span>
    </button>
  );
}

/**
 * Plays back how the search unfolded: every line is a stored record with
 * its stored time, compressed into about ten seconds. The radar lights a blip
 * per event and the list ticks along. Under reduced motion it opens at the
 * end with the whole list, and nothing plays.
 */
/**
 * Wave 5 verify: Escape closes the replay (and the header puts focus back on
 * Replay). Not while a dialog, menu or popover above the page has it, and not
 * when something else already handled the key.
 */
export function replayClosesOnKey(
  e: { key: string; defaultPrevented?: boolean },
  layerOpen: boolean,
): boolean {
  return (e.key === "Escape" || e.key === "Esc") && !e.defaultPrevented && !layerOpen;
}

const OPEN_LAYER =
  '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"][data-state="open"], [data-radix-popper-content-wrapper]';

export function RadarReplayPanel(props: { events: ReplayEvent[]; onClose: () => void; reducedMotion?: boolean }) {
  const events = props.events;
  const onCloseRef = useRef(props.onClose);
  onCloseRef.current = props.onClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!replayClosesOnKey(e, !!document.querySelector(OPEN_LAYER))) return;
      onCloseRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  const atMs = useMemo(() => events.map((e) => e.atMs), [events]);
  const duration = useMemo(() => playbackDuration(events.length), [events.length]);
  const offsets = useMemo(() => playbackOffsets(atMs, duration), [atMs, duration]);
  const still = !!props.reducedMotion;

  const [t, setT] = useState(still ? duration : 0);
  const [playing, setPlaying] = useState(!still);
  const tRef = useRef(t);
  tRef.current = t;
  const raf = useRef<number | null>(null);
  const last = useRef<number | null>(null);
  const listRef = useRef<HTMLOListElement | null>(null);

  useEffect(() => {
    if (!playing) return;
    const step = (now: number) => {
      const prev = last.current ?? now;
      last.current = now;
      const next = Math.min(duration, tRef.current + (now - prev));
      tRef.current = next;
      setT(next);
      if (next >= duration) {
        setPlaying(false);
        return;
      }
      raf.current = window.requestAnimationFrame(step);
    };
    raf.current = window.requestAnimationFrame(step);
    return () => {
      if (raf.current != null) window.cancelAnimationFrame(raf.current);
      raf.current = null;
      last.current = null;
    };
  }, [playing, duration]);

  const shown = shownAt(offsets, t);
  const current = shown > 0 ? shown - 1 : -1;
  const done = t >= duration;
  const now = realTimeAt(atMs, offsets, t);

  // Keep the newest played line in view inside the list (never the page).
  useEffect(() => {
    const list = listRef.current;
    if (!list || current < 0 || still) return;
    const item = list.children[current] as HTMLElement | undefined;
    if (!item) return;
    const top = item.offsetTop - list.offsetTop;
    if (top < list.scrollTop || top + item.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = Math.max(0, top - list.clientHeight + item.offsetHeight);
    }
  }, [current, still]);

  const playedKinds = new Set(events.slice(0, shown).map((e) => e.kind));
  const labels = REPLAY_LABELS.map((l, i) => ({
    label: l.label,
    lit: l.kinds.some((k) => playedKinds.has(k)),
    ...LABEL_SPOTS[i],
  }));
  const blips = events.slice(0, shown).map((e, i) => ({
    key: e.key,
    tone: e.unicorn ? ("unicorn" as const) : ("default" as const),
    ...blipPosition(i, e.kind),
  }));

  function togglePlay() {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (done) setT(0);
    setPlaying(true);
  }

  return (
    <section id="radar-replay" className="mc-replay" aria-label="Search replay" data-testid="radar-replay">
      {/* The card is the container: radar and list sit side by side only when
          the card itself has room (not when the viewport does). */}
      <div className="mc-replay__grid">
      <div className="mc-replay__stage">
        <RadarDisc
          className="mc-replay__radar"
          phase={playing ? "preparing" : "ready"}
          blips={blips}
          labels={labels}
          centre={now != null ? formatReplayDay(now) : ""}
        />
        <ul className="mc-radar-legend mc-replay__legend" aria-hidden="true">
          {labels.map((l) => (
            <li key={l.label} className="mc-radar__label" data-lit={l.lit ? "true" : "false"}>
              {l.label}
            </li>
          ))}
        </ul>
      </div>

      <div className="mc-replay__side">
        {still ? null : (
          <div className="mc-replay__controls">
            <button
              type="button"
              className="mc-replay-icon"
              onClick={togglePlay}
              aria-label={playing ? "Pause replay" : done ? "Play again" : "Play"}
              data-testid="radar-replay-play"
            >
              {playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
            </button>
            <input
              type="range"
              className="mc-replay__scrub"
              min={0}
              max={duration}
              step={50}
              value={Math.round(t)}
              onChange={(e) => {
                setPlaying(false);
                setT(Number(e.target.value));
              }}
              aria-label="Replay progress"
              aria-valuetext={now != null ? formatReplayMoment(now) : undefined}
            />
            <button
              type="button"
              className="mc-replay-icon"
              onClick={() => {
                setPlaying(false);
                setT(duration);
              }}
              aria-label="Skip to the end"
              disabled={done}
            >
              <SkipForward className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <ol className="mc-replay__list" ref={listRef} aria-label="What happened, in order">
          {events.map((e, i) => (
            <li
              key={e.key}
              className="mc-replay__item"
              data-played={i < shown ? "true" : "false"}
              data-current={i === current && !done ? "true" : undefined}
              data-kind={e.kind}
            >
              <time className="mc-replay__stamp mc-num" dateTime={e.at} title={formatReplayMoment(e.atMs)}>
                {formatReplayStamp(e.atMs)}
              </time>
              <span className="mc-replay__text">{e.text}</span>
            </li>
          ))}
        </ol>

        <div className="mt-2 flex justify-end">
          <button type="button" className="mc-replay-btn" onClick={props.onClose} data-testid="radar-replay-close">
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Close replay</span>
          </button>
        </div>
      </div>
      </div>
    </section>
  );
}
