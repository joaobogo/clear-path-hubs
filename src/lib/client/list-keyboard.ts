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

/** The path a candidate link opens, without query or hash. */
export function candidatePath(href: string): string {
  return href.split(/[?#]/)[0];
}

/**
 * One target per candidate, in page order. Rows mark their main link with
 * data-candidate-link, so the row's action buttons ("Give feedback",
 * "Review") never become extra stops; without marks, links are deduplicated
 * by the candidate's path, ignoring query and hash.
 */
export function candidateLinks(root: ParentNode): HTMLAnchorElement[] {
  const seen = new Set<string>();
  const out: HTMLAnchorElement[] = [];
  const marked = root.querySelectorAll<HTMLAnchorElement>("a[data-candidate-link]");
  const all = marked.length > 0 ? marked : root.querySelectorAll<HTMLAnchorElement>('a[href*="/client/candidates/"]');
  all.forEach((a) => {
    const path = candidatePath(a.getAttribute("href") ?? "");
    if (/\/client\/candidates\/(reveal)?$/.test(path) || seen.has(path)) return;
    if (a.offsetParent === null) return; // hidden copy (phone vs desktop layout)
    seen.add(path);
    out.push(a);
  });
  return out;
}

/** The row a link sits in gets data-kbd-current, so the highlight is visible. */
function markRow(root: ParentNode, link: HTMLElement) {
  root.querySelectorAll("[data-kbd-current]").forEach((el) => el.removeAttribute("data-kbd-current"));
  const row = link.closest("[data-candidate-row]") ?? link.closest("tr, li");
  row?.setAttribute("data-kbd-current", "");
}

export function handleListKey(e: KeyboardEvent, root: ParentNode | null): boolean {
  if (!root || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return false;
  const links = candidateLinks(root);
  // Focus anywhere inside a row counts as that row, so J from a row's
  // button moves to the next row, not the next button.
  const active = document.activeElement as HTMLElement | null;
  const activeRow = active?.closest?.("[data-candidate-row]") ?? null;
  const current = links.findIndex(
    (a) => a === active || (activeRow !== null && a.closest("[data-candidate-row]") === activeRow),
  );
  const i = nextIndex(e.key, current, links.length);
  if (i == null) return false;
  e.preventDefault();
  links[i].focus();
  links[i].scrollIntoView({ block: "nearest" });
  markRow(root, links[i]);
  return true;
}
