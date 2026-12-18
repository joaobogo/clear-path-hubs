/**
 * Round 3 · keyboard review on the candidate profile (report 18 Dec, item 5 /
 * section 4 "Keyboard"): S shortlists, N opens "not a fit" (the same reason
 * dialog the button opens), → goes to the next candidate for the role.
 * Ignored while typing, with Ctrl / Cmd / Alt held (Cmd/Ctrl+K search stays),
 * while a dialog is open, and for any action the candidate's stage does not
 * offer. Pure, so the rules are tested without a browser.
 */
import { isTypingTarget } from "@/lib/client/list-keyboard";

export type ReviewKey = "shortlist" | "not_a_fit" | "next";

export type ReviewKeyEvent = {
  key: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  target?: EventTarget | null;
  repeat?: boolean;
};

export function reviewKeyAction(
  e: ReviewKeyEvent,
  can: { shortlist: boolean; notAFit: boolean; next: boolean; blocked?: boolean },
): ReviewKey | null {
  if (can.blocked || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return null;
  if (isTypingTarget(e.target ?? null)) return null;
  const t = e.target as HTMLElement | null;
  // Inside an open dialog or menu the keys belong to it.
  if (t && typeof t.closest === "function" && t.closest('[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"]')) {
    return null;
  }
  if ((e.key === "s" || e.key === "S") && !e.shiftKey && can.shortlist) return "shortlist";
  if ((e.key === "n" || e.key === "N") && !e.shiftKey && can.notAFit) return "not_a_fit";
  if (e.key === "ArrowRight" && can.next) return "next";
  return null;
}

/** The hint under the score hero: only the keys that do something here. */
export function reviewKeyHint(can: { shortlist: boolean; notAFit: boolean; next: boolean }): string | null {
  const parts: string[] = [];
  if (can.shortlist) parts.push("S shortlist");
  if (can.notAFit) parts.push("N not a fit");
  if (can.next) parts.push("→ next");
  return parts.length ? `Keys: ${parts.join(" · ")}` : null;
}
