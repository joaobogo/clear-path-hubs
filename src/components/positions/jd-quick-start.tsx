import { useEffect, useRef, useState } from "react";
import { FileText, X } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { JD_INTERACTIVE_TIMEOUT_MS, requestJdParse } from "@/lib/jd-parse-client";
import { JD_ACCEPT_ATTR } from "@/lib/express-intake-schema";
import { prefillFromRead, withTypedBasics, type JdPrefill } from "@/lib/positions/jd-prefill";
import { jdShortMessage, jdTextState } from "@/lib/positions/jd-length";

/**
 * The New role page's "paste it and we fill it" block: the role basics, the
 * job description (pasted or uploaded), and the read that turns them into a
 * filled role. The read is the public intake's own reader; whatever it
 * leaves empty (or all of it, when it fails or runs out of time) comes from
 * the instant in-browser reader and the plain facts the description states
 * (prefillFromRead), so a client is never stuck and the summary is never
 * nearly empty (QA 18 Dec, finding 1a).
 */
const MAX_FILE_BYTES = 10 * 1024 * 1024;
/**
 * The whole read, model included, gives up after this and fills the role
 * from the instant read instead (QA 18 Dec: "Reading…" stayed up past 20 s).
 */
export const JD_QUICK_START_TIMEOUT_MS = JD_INTERACTIVE_TIMEOUT_MS;
/** Radix Select cannot hold "" as a value: "Not sure" is this, stored as "". */
const NOT_SURE = "unsure";
const WORK = [
  [NOT_SURE, "Not sure"],
  ["remote", "Remote"],
  ["hybrid", "Hybrid"],
  ["onsite", "On-site"],
] as const;

/** What a read gives the page: the role to prefill, and whether the full read finished. */
export type JdReadResult = { prefill: JdPrefill; partial: boolean };

async function fileToBase64(file: File): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < buf.length; i += 0x8000) {
    binary += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

export type JdQuickStart = ReturnType<typeof useJdQuickStart>;

export function useJdQuickStart() {
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [location, setLocation] = useState("");
  const [workModel, setWorkModel] = useState("");
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // "That's too short to read…" under the box, with "Continue without it"
  // (QA round 3, A4). Shown when the page is asked to start with too little.
  const [shortNotice, setShortNotice] = useState(false);
  // The read in flight, so Cancel can stop it (QA round 3, A2).
  const inFlight = useRef<AbortController | null>(null);

  // Leaving the page stops the read too.
  useEffect(() => () => inFlight.current?.abort(), []);

  const textState = jdTextState(text, file !== null);
  /** Enough to read: a file, or at least JD_MIN_WORDS words. */
  const hasDescription = textState === "file" || textState === "enough";
  const shortMessage = shortNotice ? jdShortMessage(textState) : null;

  /** Stops the read in flight; the form is editable again, with no message. */
  function cancel() {
    inFlight.current?.abort();
    inFlight.current = null;
    setReading(false);
    setError(null);
  }

  /**
   * Read the description. Resolves the prefill, or null with `error` set:
   * every way this can end without a role shows a message (QA 18 Dec: a
   * failed read once came back with nothing on screen).
   */
  async function read(title: string): Promise<JdReadResult | null> {
    setError(null);
    setShortNotice(false);
    inFlight.current?.abort();
    const ctl = new AbortController();
    inFlight.current = ctl;
    setReading(true);
    try {
      const typed: Partial<JdPrefill> = {
        title,
        location,
        work_model: (workModel || undefined) as JdPrefill["work_model"],
      };
      let payload: { filename: string; mime: string; base64: string } | undefined;
      if (file) {
        if (file.size > MAX_FILE_BYTES) {
          setError("That file is over 10 MB. Paste the text instead.");
          return null;
        }
        payload = { filename: file.name, mime: file.type, base64: await fileToBase64(file) };
        if (ctl.signal.aborted) return null;
      }
      const outcome = await requestJdParse(
        {
          roleTitle: title,
          jobDescriptionText: payload ? undefined : text.trim(),
          file: payload,
        },
        { timeoutMs: JD_QUICK_START_TIMEOUT_MS, signal: ctl.signal },
      );
      // Cancelled: back to the form as it was, no message.
      if (outcome.kind === "aborted" || ctl.signal.aborted) return null;
      if (outcome.kind === "ok") {
        const source = outcome.data.text ?? text;
        return {
          prefill: withTypedBasics(
            prefillFromRead(
              { blueprint: outcome.data.blueprint, requirements: outcome.data.suggestions },
              source,
              { title: title || null },
            ),
            typed,
          ),
          partial: false,
        };
      }
      // The reader is down, busy or out of time: the instant reader and the
      // plain facts still get the basics out of pasted text. A file we could
      // not read has no text to fall back on.
      const fallbackText = outcome.kind === "failed" && outcome.text ? outcome.text : payload ? "" : text;
      if (fallbackText.trim()) {
        return {
          prefill: withTypedBasics(prefillFromRead(null, fallbackText, { title: title || null }), typed),
          partial: true,
        };
      }
      setError(
        outcome.kind === "failed" && outcome.message
          ? outcome.message
          : "We couldn't read that file. Paste the description as text instead.",
      );
      return null;
    } catch {
      if (ctl.signal.aborted) return null;
      setError("We couldn't read the description. Try again, or paste it as text.");
      return null;
    } finally {
      if (inFlight.current === ctl) {
        inFlight.current = null;
        setReading(false);
      }
    }
  }

  return {
    text,
    setText,
    file,
    setFile,
    location,
    setLocation,
    workModel,
    setWorkModel,
    reading,
    error,
    setError,
    hasDescription,
    textState,
    shortMessage,
    setShortNotice,
    read,
    cancel,
  };
}

export function JdQuickStartFields({
  jd,
  disabled,
  onContinueWithout,
}: {
  jd: JdQuickStart;
  disabled?: boolean;
  /** "Continue without it": start the role from the title alone. */
  onContinueWithout?: () => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="new-role-location">Location (optional)</Label>
          <Input
            id="new-role-location"
            value={jd.location}
            onChange={(e) => jd.setLocation(e.target.value)}
            placeholder="e.g. Lisbon or Remote"
            disabled={disabled}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="new-role-work">Work arrangement (optional)</Label>
          {/* The app's own Select (Radar-skinned inside the switch-on look),
              never the browser's own select box (round 3 design rules). */}
          <Select
            value={jd.workModel || NOT_SURE}
            onValueChange={(v) => jd.setWorkModel(v === NOT_SURE ? "" : v)}
            disabled={disabled}
          >
            <SelectTrigger id="new-role-work" data-qa-action="client-new-role-work">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {WORK.map(([v, l]) => (
                <SelectItem key={v} value={v}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="new-role-jd">Job description</Label>
        {jd.file ? (
          <div className="flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <FileText className="h-4 w-4 shrink-0" aria-hidden />
              <span className="truncate">{jd.file.name}</span>
            </span>
            <button
              type="button"
              onClick={() => jd.setFile(null)}
              disabled={disabled}
              aria-label="Remove file"
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <Textarea
            id="new-role-jd"
            rows={8}
            value={jd.text}
            onChange={(e) => {
              jd.setText(e.target.value);
              jd.setShortNotice(false);
            }}
            placeholder="Paste the full job description. We'll read the seniority, salary, must-haves and the rest, and fill the role for you."
            disabled={disabled}
            data-qa-action="client-new-role-jd"
            aria-describedby={jd.shortMessage ? "new-role-jd-short" : undefined}
          />
        )}
        {jd.shortMessage ? (
          <div
            id="new-role-jd-short"
            className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm"
            role="status"
            data-testid="jd-too-short"
          >
            <p className="min-w-0 flex-1 text-muted-foreground">{jd.shortMessage}</p>
            {onContinueWithout ? (
              <button
                type="button"
                onClick={onContinueWithout}
                disabled={disabled}
                className="shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-muted disabled:opacity-50"
                data-qa-action="client-new-role-continue-without-jd"
              >
                Continue without it
              </button>
            ) : null}
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <span>Or</span>
          <button
            type="button"
            className="text-primary hover:underline"
            onClick={() => fileInput.current?.click()}
            disabled={disabled}
          >
            upload a file
          </button>
          <span>(PDF, Word or text, up to 10 MB).</span>
          <input
            ref={fileInput}
            type="file"
            accept={JD_ACCEPT_ATTR}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              jd.setFile(f);
              jd.setError(null);
              jd.setShortNotice(false);
              e.target.value = "";
            }}
          />
        </div>
      </div>
      {jd.error && (
        <p className="text-sm text-destructive" role="alert">
          {jd.error}
        </p>
      )}
    </div>
  );
}
