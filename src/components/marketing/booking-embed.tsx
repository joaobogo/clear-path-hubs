import { BOOKING_EMBED_URL, BOOKING_ENABLED } from "@/config/booking";
import { BookCallButton } from "@/components/marketing/book-call-button";
import { cn } from "@/lib/utils";

/** The Google Calendar booking page in an iframe. Nothing while booking is off. */
export function BookingEmbed({ className, height = 680 }: { className?: string; height?: number }) {
  if (!BOOKING_ENABLED || !BOOKING_EMBED_URL) return null;
  // A calendar-shaped placeholder sits behind the frame. The booking page
  // paints over it once it loads, so it needs no script and never lingers.
  return (
    <div
      className={cn("relative isolate overflow-hidden rounded-xl", className)}
      style={{ height }}
    >
      <div aria-hidden className="absolute inset-0 -z-10 bg-white p-6">
        <div className="booking-skeleton h-5 w-48 rounded" />
        <div className="booking-skeleton mt-3 h-3 w-72 max-w-full rounded" />
        <div className="mt-8 grid grid-cols-7 gap-2">
          {Array.from({ length: 35 }, (_, i) => (
            <div key={i} className="booking-skeleton aspect-square rounded-md" />
          ))}
        </div>
      </div>
      <iframe
        src={BOOKING_EMBED_URL}
        title="Book a call with TaaSFlow"
        loading="lazy"
        className="block h-full w-full bg-transparent"
        style={{ border: 0, width: "100%", height }}
      />
    </div>
  );
}

/**
 * The /contact booking section: heading, one line, the embed and a new-tab
 * fallback. Nothing while booking is off.
 */
export function BookingSection({ className }: { className?: string }) {
  if (!BOOKING_ENABLED) return null;
  return (
    <section
      id="book-a-call"
      aria-labelledby="book-a-call-title"
      className={cn(
        "scroll-mt-24 rounded-2xl border border-[color:var(--brand-navy)]/10 bg-white p-5 sm:p-8",
        className,
      )}
    >
      <h2
        id="book-a-call-title"
        className="font-[family-name:var(--brand-font-display)] text-2xl font-semibold tracking-tight"
      >
        Book a call
      </h2>
      <p className="mt-2 max-w-2xl text-[color:var(--brand-navy)]/80">
        A short intro call on Google Meet. Choose a slot below and it goes straight into our
        calendar.
      </p>
      <BookingEmbed className="mt-6" />
      <p className="mt-3 text-sm">
        <BookCallButton source="contact_embed" className="min-h-0">
          Open in a new tab
        </BookCallButton>
      </p>
    </section>
  );
}
