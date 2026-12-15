/**
 * The candidate's introduction video, playing in place on their profile.
 *
 * Renders nothing at all when no video is attached — no empty player, no
 * placeholder, no dead control, no line explaining an absence. When one exists
 * it plays inline, high on the page, so the client sees and hears the person
 * without leaving the profile. A link that no longer resolves degrades to one
 * plain line and leaves the rest of the page untouched.
 */
import { useState } from "react";
import { Play } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { resolveIntroVideo } from "@/lib/candidate-video.functions";

/** "2 min 40 sec" reads as a couple of minutes, not a commitment. */
export function formatVideoLength(seconds: number | null | undefined): string | null {
  const total = Number(seconds);
  if (!Number.isFinite(total) || total <= 0) return null;
  const rounded = Math.round(total);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  if (mins === 0) return `${secs} sec`;
  if (secs === 0) return `${mins} min`;
  return `${mins} min ${secs} sec`;
}

/** Start playback on the click that mounted the player. */
function withAutoplay(embedUrl: string): string {
  try {
    const u = new URL(embedUrl);
    if (u.hostname.endsWith("loom.com")) {
      u.searchParams.set("autoplay", "1");
      // A client watches; they do not react or comment on a candidate's video.
      u.searchParams.set("hide_share", "true");
      u.searchParams.set("hideEmbedTopBar", "true");
      u.searchParams.set("hide_owner", "true");
      u.searchParams.set("hide_title", "true");
    }
    return u.toString();
  } catch {
    return embedUrl;
  }
}

export function IntroVideoPanel({
  matchId,
  video,
  candidateName,
  className,
}: {
  matchId: string;
  video: { url: string; embed_url: string } | null | undefined;
  candidateName: string;
  className?: string;
}) {
  const resolve = useServerFn(resolveIntroVideo);
  const [playing, setPlaying] = useState(false);
  const probe = useQuery({
    queryKey: ["intro-video", matchId],
    queryFn: () => resolve({ data: { match_id: matchId } }),
    enabled: Boolean(video && matchId),
    staleTime: 5 * 60 * 1000,
  });

  if (!video) return null;

  const dead = probe.data && probe.data.available === false;
  if (dead) {
    return (
      <p
        className={
          className ? `${className} text-sm text-muted-foreground` : "text-sm text-muted-foreground"
        }
      >
        This candidate&apos;s video introduction is no longer available.
      </p>
    );
  }

  const length = formatVideoLength(probe.data?.duration_seconds);

  return (
    <section
      aria-label={`Video introduction from ${candidateName}`}
      className={
        className
          ? `${className} overflow-hidden rounded-xl border bg-card`
          : "overflow-hidden rounded-xl border bg-card"
      }
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 pt-4">
        <h2 className="text-sm font-semibold">
          Introduction from {candidateName.split(" ")[0] ?? candidateName}
        </h2>
        {length && <span className="text-xs text-muted-foreground">{length}</span>}
      </div>
      {/* Warm the connection before the iframe asks for anything: the DNS
          lookup, TCP handshake and TLS negotiation to Loom all happen while
          the rest of the page is still rendering, so the player has a live
          connection waiting rather than starting from cold. */}
      <link rel="preconnect" href="https://www.loom.com" />
      <link rel="preconnect" href="https://cdn.loom.com" crossOrigin="" />
      <link rel="dns-prefetch" href="https://www.loom.com" />
      <link rel="dns-prefetch" href="https://drive.google.com" />
      {/* The player loads underneath a poster and play button; a click starts
          it. An embedded player that never painted left a large black box with
          no control at all (audit 14 Dec, M13). */}
      <div className="relative mt-3 aspect-video w-full bg-[color:var(--brand-navy)]">
        <iframe
          src={playing ? withAutoplay(video.embed_url) : video.embed_url}
          title={`Video introduction from ${candidateName}`}
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
          loading="eager"
          className="absolute inset-0 h-full w-full border-0"
        />
        {!playing && (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="group absolute inset-0 flex h-full w-full items-center justify-center bg-[color:var(--brand-navy)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`Play the video introduction from ${candidateName}`}
          >
            {probe.data?.thumbnail_url ? (
              <img
                src={probe.data.thumbnail_url}
                alt=""
                className="absolute inset-0 h-full w-full object-contain"
                decoding="async"
              />
            ) : null}
            <span className="relative inline-flex h-16 w-16 items-center justify-center rounded-full bg-white/95 text-[color:var(--brand-navy)] shadow-lg transition group-hover:scale-105">
              <Play className="ml-1 h-7 w-7" aria-hidden />
            </span>
          </button>
        )}
      </div>
      {/* The host's own page, for a reader whose browser blocks the embedded
          player (a Drive file only plays in-page when shared by link). */}
      <a
        href={video.url}
        target="_blank"
        rel="noopener noreferrer"
        className="block px-4 py-2 text-xs text-primary hover:underline"
      >
        Open the video in a new tab ↗
      </a>
    </section>
  );
}
