/**
 * "Book a call" stays invisible until the owner's Google Calendar booking link
 * is set, and only a calendar.google.com appointments URL is ever accepted.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { bookingEmbedUrl, isGoogleBookingUrl, resolveBookingUrl } from "@/config/booking";

const VALID = "https://calendar.google.com/calendar/appointments/schedules/AcZssZ0example?hl=en";

async function loadWith(envValue: string | undefined) {
  vi.resetModules();
  vi.stubEnv("VITE_BOOKING_URL", envValue ?? "");
  const config = await import("@/config/booking");
  const { BookCallButton } = await import("@/components/marketing/book-call-button");
  const { BookingEmbed, BookingSection } = await import("@/components/marketing/booking-embed");
  const html = {
    button: renderToStaticMarkup(createElement(BookCallButton, { source: "test" })),
    embed: renderToStaticMarkup(createElement(BookingEmbed)),
    section: renderToStaticMarkup(createElement(BookingSection)),
  };
  return { config, html };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("booking config", () => {
  it("with no link, booking is off and every booking element renders nothing", async () => {
    const { config, html } = await loadWith(undefined);
    expect(config.DEFAULT_BOOKING_URL).toBe("");
    expect(config.BOOKING_ENABLED).toBe(false);
    expect(config.BOOKING_URL).toBeNull();
    expect(config.BOOKING_EMBED_URL).toBeNull();
    expect(html.button).toBe("");
    expect(html.embed).toBe("");
    expect(html.section).toBe("");
  });

  it("a Google Calendar appointments link turns booking on", async () => {
    const { config, html } = await loadWith(`  ${VALID}  `);
    expect(config.BOOKING_ENABLED).toBe(true);
    expect(config.BOOKING_URL).toBe(VALID);
    const embed = new URL(config.BOOKING_EMBED_URL!);
    expect(embed.hostname).toBe("calendar.google.com");
    expect(embed.searchParams.get("gv")).toBe("true");
    expect(embed.searchParams.get("hl")).toBe("en");

    expect(html.button).toContain(`href="${VALID.replace(/&/g, "&amp;")}"`);
    expect(html.button).toContain('target="_blank"');
    expect(html.button).toContain('rel="noopener noreferrer"');
    expect(html.button).toContain("Book a call");
    expect(html.embed).toContain("<iframe");
    expect(html.embed).toContain("gv=true");
    expect(html.section).toContain('id="book-a-call"');
    expect(html.section).toContain("Open in a new tab");
  });

  it("rejects anything that is not a Google Calendar appointments URL", async () => {
    for (const bad of [
      "https://calendly.com/taasflow/intro",
      "http://calendar.google.com/calendar/appointments/schedules/x",
      "https://calendar.google.com.evil.example/calendar/appointments/x",
      "https://calendar.google.com/calendar/u/0/r",
      "javascript:alert(1)",
      "",
    ]) {
      expect(isGoogleBookingUrl(bad), bad).toBe(false);
      expect(resolveBookingUrl(bad, ""), bad).toBeNull();
    }
    expect(isGoogleBookingUrl(VALID)).toBe(true);
    expect(bookingEmbedUrl(null)).toBeNull();

    const { config, html } = await loadWith("https://calendly.com/taasflow/intro");
    expect(config.BOOKING_ENABLED).toBe(false);
    expect(config.BOOKING_URL).toBeNull();
    expect(html.button).toBe("");
    expect(html.section).toBe("");
  });

  it("keeps the legacy redirect exports", async () => {
    const { config } = await loadWith(undefined);
    expect(config.LEGACY_BOOKING_PATHS).toContain("/book-a-call");
    expect(config.BOOKING_REDIRECT_TARGET).toBe("/contact");
    expect(typeof config.SALES_EMAIL).toBe("string");
  });
});
