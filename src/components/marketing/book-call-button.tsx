import type { ReactNode } from "react";
import { BOOKING_ENABLED, BOOKING_URL } from "@/config/booking";
import { runButtonClass, type RunButtonSize, type RunButtonVariant } from "@/components/system/run-button";
import { trackCtaClick } from "@/lib/tracking/conversions";
import { cn } from "@/lib/utils";

/** The quiet blue text link used beside a primary action (hero, pricing). */
export const BOOK_CALL_LINK_CLASS =
  "inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[color:var(--blue-600)] underline-offset-4 hover:underline";

/**
 * "Book a call": opens the owner's Google Calendar booking page in a new tab.
 * Renders nothing while booking is off (no valid link in config/booking.ts).
 *
 * `variant` "link" is a text link; "primary" / "ghost" reuse the Run button.
 */
export function BookCallButton({
  source,
  className,
  children = "Book a call",
  variant = "link",
  size = "md",
}: {
  /** Where the button sits, for CTA tracking, e.g. "header" or "pricing". */
  source: string;
  className?: string;
  children?: ReactNode;
  variant?: RunButtonVariant | "link";
  size?: RunButtonSize;
}) {
  if (!BOOKING_ENABLED || !BOOKING_URL) return null;
  return (
    <a
      href={BOOKING_URL}
      target="_blank"
      rel="noopener noreferrer"
      data-booking-source={source}
      className={cn(variant === "link" ? BOOK_CALL_LINK_CLASS : runButtonClass(variant, size), className)}
      onClick={() =>
        trackCtaClick("book_a_call", { ctaLocation: source, destination: "google_calendar" })
      }
    >
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
