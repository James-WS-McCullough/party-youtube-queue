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

### 📺 Host / TV page (`/`)

- The video fills the screen. A small QR code sits in the corner (it can be hidden in settings) and gets big when the queue is empty.
- **Lower-third toasts** pop up when a guest adds a video ("Sam added …") and ~20 seconds before the current video ends ("Next up …", or a nudge to add more if the queue is empty).
- **Smooth transitions:** when the queue moves on, the audio fades out and a title card fades in explaining why ("⏭️ Skipped by popular vote", "⏱️ Too long — skipped", "🎬 Now playing") with the next video's title, then everything fades back in.
- **Move the mouse** to reveal the now-playing bar and the ⚙️ settings button: votes needed to skip, max video length (default 15 min, or no limit), show/hide the QR code, skip now, and fullscreen. Clicking the video pauses or plays it.

### 📱 Guest page (`/add`)

- Guests pick a **nickname** once (remembered on their phone), which shows up as "added by …" on the queue and the TV.
- Paste a YouTube link to add it. Accepted links: `youtube.com/watch?v=…`, `youtu.be/…`, `/shorts/…`, `/embed/…`, `/live/…`, `m.`/`music.` subdomains, or a bare 11-character video ID. Duplicates and over-length videos are rejected.
- **Vote to skip** once per video. When votes reach the threshold (default **3**) the video is skipped.
- **Your own songs:** remove them from the queue with 🗑️, or skip your own song instantly while it's playing.

### Video length

On add, the server looks up the length from the video's YouTube watch page (no API key needed). If that fails (for example, YouTube changes the page or shows a consent wall), the video is accepted, and the TV player checks the real duration once it starts playing and skips it if it's over the limit. Lowering the limit removes any already-queued videos with a known length over the new limit.

### API

| Route | Body | Purpose |
| --- | --- | --- |
| `GET /api/queue?guestId=` | — | Current state. Items include `addedBy`, `duration` and `mine` (true for the requesting guest's own items). |
| `POST /api/queue` | `{ url, guestId, nickname }` | Add a video |
| `POST /api/remove` | `{ guestId, itemId }` | Remove one of your own queued videos |
| `POST /api/skip` | `{ guestId, itemId }` | Vote to skip (instant if it's your own video) |
| `POST /api/next` | `{ currentId, reason }` | Advance. Used by the TV when a video ends, errors, runs too long, or the host skips. |
| `POST /api/settings` | `{ skipThreshold?, maxDurationMinutes? }` | Change settings (`maxDurationMinutes: 0` = no limit) |

Guest IDs are never sent back to clients, so a guest can't see another guest's ID and pretend to be them to remove their songs.

## Limitations

- State is **in memory** — it resets when the server restarts, and it needs a single long-running
  Node process (`next start`), not serverless hosting like Vercel.
- There's no host auth: anyone on the network could call `/api/next` or `/api/settings` directly.
- Guest IDs live in `localStorage`, so someone determined could clear it (or use incognito) to vote twice.
