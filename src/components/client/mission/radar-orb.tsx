import { useEffect, useRef, useState } from "react";

/**
 * Deep Search Radar orb (build spec v3, section 4.3): a glossy glass-and-plasma
 * sphere built from layers (halo, core, two plasma swirls and a caustic clipped
 * to the sphere, a specular highlight, a tilted orbit with a particle).
 *
 * Decorative: always aria-hidden, the words beside it carry the meaning. As a
 * button (activation only) it is a real <button> with an aria-label and a 44px
 * minimum hit area.
 *
 * Motion lives in mission-control.css and runs only while the tab is visible
 * (MissionControlScope) and the orb itself is on screen (data-visible, from an
 * IntersectionObserver here). Reduced motion leaves a still, glossy sphere.
 * `state` must come from real data; it changes speed and colour, never meaning.
 */
export type OrbState = "idle" | "working" | "done" | "attention";
export type OrbSize = "S" | "M" | "L" | "XL";

export const ORB_PX: Record<OrbSize, number> = { S: 40, M: 64, L: 140, XL: 280 };

function useOnScreen<T extends Element>() {
  const ref = useRef<T | null>(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) setVisible(e.isIntersecting);
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return { ref, visible };
}

function Layers({ label }: { label?: string }) {
  return (
    <>
      <span className="o-halo" />
      <span className="o-core" />
      <span className="o-clip">
        <i className="o-sw o-a" />
        <i className="o-sw o-b" />
        <i className="o-caustic" />
      </span>
      <span className="o-spec" />
      <span className="o-ring">
        <i className="o-orbit" />
      </span>
      <span className="o-done" />
      {label ? <span className="mc-orb__label">{label}</span> : null}
    </>
  );
}

export function RadarOrb(props: {
  size: OrbSize;
  state?: OrbState;
  /** Short overlay word, e.g. ACTIVATE. Hidden from screen readers. */
  label?: string;
  asButton?: { label: string; onClick: () => void };
}) {
  const state = props.state ?? "idle";
  const px = ORB_PX[props.size];
  const { ref, visible } = useOnScreen<HTMLElement>();
  const common = {
    "data-size": props.size,
    "data-state": state,
    "data-visible": visible ? "true" : "false",
  };
  if (props.asButton) {
    const hit = Math.max(px, 44);
    return (
      <button
        ref={ref as React.RefObject<HTMLButtonElement>}
        type="button"
        className="mc-orb"
        {...common}
        style={{ width: px, height: px, minWidth: hit, minHeight: hit }}
        aria-label={props.asButton.label}
        onClick={props.asButton.onClick}
      >
        <span aria-hidden="true" style={{ position: "absolute", inset: 0 }}>
          <Layers label={props.label} />
        </span>
      </button>
    );
  }
  return (
    <span
      ref={ref as React.RefObject<HTMLSpanElement>}
      className="mc-orb"
      {...common}
      style={{ width: px, height: px }}
      aria-hidden="true"
      data-testid="radar-orb"
    >
      <Layers label={props.label} />
    </span>
  );
}
