import { cn } from "@/lib/utils";

const LANGUAGES = [
  "English",
  "German",
  "Portuguese",
  "Dutch",
  "Mandarin",
  "Japanese",
  "Arabic",
  "French",
] as const;

/**
 * The languages line under the proof figures. Screen readers get the
 * sentence once; sighted visitors get the names drifting past, which stops
 * while the pointer or focus is on it, when the hero's pause button is used,
 * and entirely under reduced motion (the names then sit still and wrap).
 */
export function HeroLanguages({ paused = false }: { paused?: boolean }) {
  return (
    <div className="narrow -mt-1 flex items-center gap-2 text-[13px] leading-relaxed text-[color:var(--faint)]">
      <p className="sr-only">
        Recruited in English, German, Portuguese, Dutch, Mandarin, Japanese, Arabic and French — and
        more.
      </p>
      <span aria-hidden className="shrink-0">
        Recruited in
      </span>
      <span aria-hidden className={cn("hero-langs min-w-0 flex-1", paused && "is-paused")}>
        <span className="hero-langs-track">
          {[0, 1].map((copy) => (
            <span key={copy} className="hero-langs-set">
              {LANGUAGES.map((l) => (
                <span key={l} className="text-[color:var(--ink)]">
                  {l}
                </span>
              ))}
            </span>
          ))}
        </span>
      </span>
      <span aria-hidden className="shrink-0">
        and more
      </span>
    </div>
  );
}
