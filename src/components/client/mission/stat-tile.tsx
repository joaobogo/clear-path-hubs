/** The words shown wherever a number has no verified source (spec rule 3). */
export const NO_VERIFIED_DATA = "No verified data yet";

/**
 * One figure with its label. `null` means the backend cannot prove a value, and
 * reads "No verified data yet"; it is never shown as 0 or as a placeholder.
 */
export function StatTile(props: {
  label: string;
  value: number | string | null;
  format?: (v: number) => string;
}) {
  const empty = props.value === null || props.value === undefined;
  const text = empty
    ? NO_VERIFIED_DATA
    : typeof props.value === "number"
      ? (props.format ?? ((v: number) => v.toLocaleString("en-GB")))(props.value)
      : props.value;
  return (
    <div className="mc-stat">
      <div className="mc-stat__label">{props.label}</div>
      <div className="mc-stat__value mc-num" data-empty={empty ? "true" : "false"}>
        {text}
      </div>
    </div>
  );
}
