/**
 * J / K through the candidate list (spec 9B "Keyboard flow"): client-side
 * only, no new actions. J moves focus to the next candidate link, K to the
 * previous one, and Enter opens it because it is a real link. Ignored while
 * typing, and with Ctrl, Cmd or Alt held, so it never clashes with the
 * workspace's Cmd/Ctrl+K search.
 */
export function nextIndex(key: string, current: number, count: number): number | null {
  if (count <= 0) return null;
  if (key === "j" || key === "J") return current < 0 ? 0 : Math.min(count - 1, current + 1);
  if (key === "k" || key === "K") return current < 0 ? 0 : Math.max(0, current - 1);
  return null;
}

export function isTypingTarget(el: EventTarget | null): boolean {
  const t = el as HTMLElement | null;
  if (!t || typeof t.tagName !== "string") return false;
  const tag = t.tagName.toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || t.isContentEditable === true;
}

/** Candidate links inside the list, one per candidate, in page order. */
export function candidateLinks(root: ParentNode): HTMLAnchorElement[] {
  const seen = new Set<string>();
  const out: HTMLAnchorElement[] = [];
  root.querySelectorAll<HTMLAnchorElement>('a[href*="/client/candidates/"]').forEach((a) => {
    const href = a.getAttribute("href") ?? "";
    if (/\/client\/candidates\/(reveal)?$/.test(href) || seen.has(href)) return;
    if (a.offsetParent === null) return; // hidden copy (phone vs desktop layout)
    seen.add(href);
    out.push(a);
  });
  return out;
}

export function handleListKey(e: KeyboardEvent, root: ParentNode | null): boolean {
  if (!root || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return false;
  const links = candidateLinks(root);
  const current = links.findIndex((a) => a === document.activeElement);
  const i = nextIndex(e.key, current, links.length);
  if (i == null) return false;
  e.preventDefault();
  links[i].focus();
  links[i].scrollIntoView({ block: "nearest" });
  return true;
}
