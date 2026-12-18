/**
 * Day · month · year for a date the client types (test report 18 Dec): the
 * browser's date box follows the browser's language, so a UK or Portuguese
 * client could see month/day/year. The app reads dates the en-GB way, so the
 * editor asks in that order and stores the usual YYYY-MM-DD. Pure.
 */
export type DmyParts = { day: string; month: string; year: string };

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function splitIsoDate(iso: string | null | undefined): DmyParts {
  const m = ISO.exec(String(iso ?? "").trim());
  if (!m) return { day: "", month: "", year: "" };
  return { day: m[3]!, month: m[2]!, year: m[1]! };
}

/**
 * The parts as YYYY-MM-DD; "" when all are empty; null while incomplete or
 * when the day does not exist (31 February).
 */
export function joinDmy(p: DmyParts): string | null {
  const d = p.day.trim();
  const mo = p.month.trim();
  const y = p.year.trim();
  if (!d && !mo && !y) return "";
  if (!/^\d{1,2}$/.test(d) || !/^\d{1,2}$/.test(mo) || !/^\d{4}$/.test(y)) return null;
  const day = Number(d);
  const month = Number(mo);
  const year = Number(y);
  if (month < 1 || month > 12 || day < 1) return null;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day > last) return null;
  return `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
