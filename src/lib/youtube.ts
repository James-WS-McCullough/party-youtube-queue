const ID_RE = /^[A-Za-z0-9_-]{11}$/;

/**
 * Pull the 11-character video ID out of the many shapes a YouTube link can take:
 * youtube.com/watch?v=ID, youtu.be/ID, /shorts/ID, /embed/ID, /live/ID,
 * m./music. subdomains, or a bare ID.
 */
export function parseVideoId(input: string): string | null {
  const raw = input.trim();
  if (ID_RE.test(raw)) return raw;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^(www|m|music)\./, "");
  let candidate: string | null = null;

  if (host === "youtu.be") {
    candidate = url.pathname.split("/")[1] ?? null;
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (url.pathname === "/watch") {
      candidate = url.searchParams.get("v");
    } else {
      const [, kind, id] = url.pathname.split("/");
      if (["shorts", "embed", "live", "v"].includes(kind)) candidate = id ?? null;
    }
  }

  return candidate && ID_RE.test(candidate) ? candidate : null;
}

/** Best-effort title lookup via YouTube's keyless oEmbed endpoint. */
export async function fetchVideoTitle(videoId: string): Promise<string | null> {
  try {
    const target = encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`);
    const res = await fetch(`https://www.youtube.com/oembed?url=${target}&format=json`, {
      signal: AbortSignal.timeout(3000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { title?: unknown };
    return typeof data.title === "string" ? data.title : null;
  } catch {
    return null;
  }
}

export const thumbnailUrl = (videoId: string) =>
  `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;

/**
 * Best-effort duration lookup (seconds). oEmbed doesn't expose length and the
 * Data API needs a key, so read `lengthSeconds` from the watch page. Returns
 * null if YouTube blocks/changes the page or the video is live — the host
 * player re-checks the real duration once it starts playing as a backstop.
 */
export async function fetchVideoDuration(videoId: string): Promise<number | null> {
  try {
    const res = await fetch(`https://www.youtube.com/watch?v=${videoId}&hl=en`, {
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
      headers: {
        "Accept-Language": "en-US,en;q=0.9",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        // Skip the EU cookie-consent interstitial.
        Cookie: "CONSENT=YES+cb; SOCS=CAI",
      },
    });
    if (!res.ok) return null;
    const match = (await res.text()).match(/"lengthSeconds":"(\d+)"/);
    const seconds = match ? Number(match[1]) : 0;
    return seconds > 0 ? seconds : null;
  } catch {
    return null;
  }
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}
