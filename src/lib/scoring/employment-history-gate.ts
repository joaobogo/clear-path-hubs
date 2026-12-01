import { employmentIntervals } from "../cv/employment-dates";
import { profileFieldOrigin, type ProfileTextInput } from "./profile-text";

type Row = Record<string, unknown>;
const row = (value: unknown): Row | null =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Row : null;
const nonempty = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

/** Readiness only: this never supplies dates or evidence to the scoring engine. */
export function employmentHistorySource(
  cvText: string,
  profile: ProfileTextInput | null | undefined,
  asOf = new Date(),
): "cv" | "recruiter_verified_profile" | null {
  if (employmentIntervals(cvText, asOf).length > 0) return "cv";
  if (!profile || profileFieldOrigin(profile.consent, "experience") !== "recruiter") return null;
  const provenance = row(row(row(profile.consent)?.["provenance"])?.["experience"]);
  if (!nonempty(provenance?.["corrected_by"]) ||
      !nonempty(provenance?.["corrected_at"]) ||
      !Number.isFinite(Date.parse(provenance["corrected_at"])) ||
      !nonempty(provenance["note"]) || !Array.isArray(profile.experience)) return null;

  const dated = profile.experience.some((entry: unknown) => {
    const start = row(entry)?.["start"];
    if (!nonempty(start)) return false;
    // The profile editor also stores ISO months, which the CV parser does not.
    const iso = /^(19\d{2}|20\d{2})-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?$/.exec(start.trim());
    const date = iso ? `${iso[2]}/${iso[1]}` : start.trim();
    return employmentIntervals(`Work Experience\nRole ${date} – Present`, asOf).length > 0;
  });
  return dated ? "recruiter_verified_profile" : null;
}