# 🎉 Party YouTube Queue

Put the host page on a TV/laptop, guests scan the QR code on their phones to add
YouTube videos to a shared queue — and vote to skip anything that's killing the vibe.

## Running it

```bash
npm install
npm run build
npm start          # or `npm run dev` while hacking
```

Open the host page **using your computer's LAN address** (e.g. `http://192.168.1.20:3000`,
not `localhost`) so the QR code points somewhere phones can reach. Alternatively set
`NEXT_PUBLIC_PUBLIC_URL=http://192.168.1.20:3000` before building.

Tap "start the party" once on the host page — browsers won't autoplay with sound until
the page has been interacted with.

## How it works

| Page | What it does |
| --- | --- |
| `/` (host) | Plays the queue via the YouTube IFrame API, auto-advances when a video ends (or can't be embedded), shows the QR code, up-next list, skip-vote meter, and +/− controls for the skip threshold. |
| `/add` (guest) | Paste a YouTube link to add it, see what's playing / up next, and vote to skip (once per video). |

Accepted links: `youtube.com/watch?v=…`, `youtu.be/…`, `/shorts/…`, `/embed/…`, `/live/…`,
`m.`/`music.` subdomains, or a bare 11-char video ID. Duplicates of anything already queued are rejected.

**Skip voting:** each device gets a random guest ID (stored in `localStorage`) and can vote
once per video. When votes reach the threshold (default **3**, adjustable live from the host
page) the video is skipped. Lowering the threshold below the votes already cast skips immediately.

### API

| Route | Body | Purpose |
| --- | --- | --- |
| `GET /api/queue?guestId=` | — | Current state (`current`, `upcoming`, `skipVotes`, `skipThreshold`, `hasVoted`) |
| `POST /api/queue` | `{ url }` | Add a video |
| `POST /api/skip` | `{ guestId, itemId }` | Vote to skip the current video |
| `POST /api/next` | `{ currentId }` | Advance (used by the host player when a video ends) |
| `POST /api/settings` | `{ skipThreshold }` | Change the skip threshold (1–50) |

## Limitations

- State is **in memory** — it resets when the server restarts, and it needs a single long-running
  Node process (`next start`), not serverless hosting like Vercel.
- There's no host auth: anyone on the network could call `/api/next` or `/api/settings` directly.
- Guest IDs live in `localStorage`, so someone determined could clear it (or use incognito) to vote twice.
