import { error, json, readJson, requireHost, stateFor } from "@/lib/api";
import { getBackup, MAX_BACKUP_LENGTH, setBackup, type BackupEntry } from "@/lib/store";
import { fetchVideoTitle, parseVideoId } from "@/lib/youtube";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  const denied = requireHost(req);
  if (denied) return denied;
  return json(getBackup());
}

/** Run `fn` over `items` with at most `limit` in flight. */
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/**
 * Body: { urls: string, shuffle?: boolean }. `urls` is any pasted text —
 * links separated by newlines, spaces or commas. Non-YouTube bits are skipped.
 */
export async function POST(req: Request) {
  const denied = requireHost(req);
  if (denied) return denied;

  const { urls, shuffle } = await readJson(req);
  if (typeof urls !== "string") return error("Paste some YouTube links");

  // Each line may hold a link plus anything else (e.g. a title we printed next to it).
  const ids: string[] = [];
  let skipped = 0;
  for (const line of urls.split(/\n|,/).map((l) => l.trim()).filter(Boolean)) {
    const id = line.split(/\s+/).map(parseVideoId).find(Boolean);
    if (!id) skipped++;
    else if (!ids.includes(id)) ids.push(id);
  }
  const truncated = Math.max(0, ids.length - MAX_BACKUP_LENGTH);
  ids.splice(MAX_BACKUP_LENGTH);

  // Reuse titles we already know so re-saving a long list stays quick.
  const known = new Map(getBackup().entries.map((e) => [e.videoId, e.title]));
  const entries: BackupEntry[] = await mapLimit(ids, 8, async (videoId) => ({
    videoId,
    title: known.get(videoId) ?? (await fetchVideoTitle(videoId)) ?? `YouTube video ${videoId}`,
  }));

  setBackup(entries, shuffle === true);
  return json({ count: entries.length, skipped, truncated, state: stateFor(req) });
}
