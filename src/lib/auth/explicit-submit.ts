// Sign-in runs only when the person asked for it: a real click on "Sign in"
// or Enter pressed in one of the fields. QA (Review 3, finding 7): /login
// signed in on its own once Chrome had filled saved credentials. Autofill, and
// a password manager or extension that submits the form for the page, produce
// no trusted click or key press, so their submit is ignored and the filled
// fields simply wait for the person.
//
// Pure: the page feeds it the events it sees.

export type ExplicitSubmitGate = {
  /** A click on the submit button (keyboard activation counts too). */
  noteClick(isTrusted: boolean): void;
  /** A key pressed inside the form. */
  noteKey(key: string, isTrusted: boolean): void;
  /** True once per real request: the submit handler calls this first. */
  consume(): boolean;
};

export function createExplicitSubmitGate(): ExplicitSubmitGate {
  let armed = false;
  return {
    noteClick(isTrusted) {
      if (isTrusted) armed = true;
    },
    noteKey(key, isTrusted) {
      if (isTrusted && key === "Enter") armed = true;
    },
    consume() {
      const ok = armed;
      armed = false;
      return ok;
    },
  };
}
