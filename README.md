# 🎉 Party YouTube Queue

Put the host page on a TV/laptop, guests scan the QR code on their phones to add
YouTube videos to a shared queue — and vote to skip anything that's killing the vibe.

## Running it

```bash
npm install
npm run build
npm start          # or `npm run dev` while hacking
```

Open the TV page at `http://localhost:3000`. The QR code automatically uses this computer's network IP (e.g. `http://192.168.1.20:3000/add`), so guests' phones can reach it. The server listens on all network interfaces.

If it picks the wrong address (VPNs and virtual adapters can confuse it), set it yourself when starting the server. No rebuild needed:

```bash
PUBLIC_URL=http://192.168.1.20:3000 npm start
```

On Windows PowerShell: `$env:PUBLIC_URL="http://192.168.1.20:3000"; npm start`

Phones must be on the same Wi-Fi network. If phones can't connect:

- **Windows:** allow Node.js through the firewall on private networks.
- **WSL2:** WSL has its own internal IP, so set `PUBLIC_URL` to your Windows machine's IP and forward the port.

Tap "start the party" once on the host page, because browsers won't autoplay with sound until the page has been interacted with.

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
- **Your queue:** guests see only their own songs, with each one's place in the whole queue (e.g. #3 of 7, plus "🎉 Up next!").
- **Your own songs:** remove them from the queue with 🗑️, or skip your own song instantly while it's playing.

### 🔒 Host PIN

- Set a 4-digit PIN on the TV, either on the start screen or in ⚙️ settings, where you can also change or remove it.
- On a phone, tap **🔑 Host** and enter the PIN. In host mode you get the full queue (remove anything), **Force skip** and **Pause / Play**.
- Once a PIN is set, settings, skipping, advancing, pause/play and removing other people's songs all need a host token, which you get by entering the PIN. That includes calling the API directly. A TV that doesn't have the PIN shows a 🔒 badge and asks for it.
- After 5 wrong guesses, PIN entry locks for 30 seconds. Changing the PIN logs out every other host device.
- The PIN lives in memory too, so restarting the server clears it.

### 🎶 Backup playlist

In ⚙️ settings → **Backup playlist → Edit**, paste YouTube links, one per line. Lines that aren't YouTube links are skipped, and so are duplicates. The limit is 500 songs.

- It plays whenever the guest queue is empty. **Guest picks always go first:** a new guest song plays after the current backup song finishes. It doesn't cut it off.
- It loops forever. Turn on **🔀 Shuffle** to reshuffle every lap. The same song never plays twice in a row.
- Backup songs aren't held to the guest max-length limit, but guests can still vote to skip them.
- Loading a backup playlist while nothing is playing starts it straight away.

### ↕️ Reordering (host)

In host mode on a phone, drag the ⋮⋮ grip on any song in the full queue to move it. Moves are sent as "move this song to position N", so songs added during a drag don't get lost.

### Video length

On add, the server looks up the length from the video's YouTube watch page (no API key needed). If that fails (for example, YouTube changes the page or shows a consent wall), the video is accepted, and the TV player checks the real duration once it starts playing and skips it if it's over the limit. Lowering the limit removes any already-queued videos with a known length over the new limit.

### API

| Route | Body | Purpose |
| --- | --- | --- |
| `GET /api/queue?guestId=` | — | Current state. Items include `addedBy`, `duration`, `fromBackup` and `mine` (true for the requesting guest's own items), plus `backupNext` and `backupCount`. |
| `POST /api/queue` | `{ url, guestId, nickname }` | Add a video |
| `POST /api/remove` | `{ guestId, itemId }` | Remove one of your own queued videos |
| `POST /api/skip` | `{ guestId, itemId }` | Vote to skip (instant if it's your own video) |
| `POST /api/next` | `{ currentId, reason }` | Advance. Used by the TV when a video ends, errors, runs too long, or the host skips. |
| `POST /api/settings` | `{ skipThreshold?, maxDurationMinutes? }` | Change settings (`maxDurationMinutes: 0` = no limit) 🔒 |
| `POST /api/host/pin` | `{ pin: "1234" \| null }` | Set the first PIN (open to anyone), or change/remove it (🔒). Returns a host `token`. |
| `POST /api/host/login` | `{ pin }` | Exchange the PIN for a host `token` |
| `POST /api/host/playback` | `{ paused }` | Pause or resume the TV 🔒 |
| `POST /api/host/reorder` | `{ itemId, toIndex }` | Move a queued song (0-based) 🔒 |
| `GET` / `POST /api/host/backup` | `{ urls, shuffle? }` | Read or replace the backup playlist (`urls` is pasted text) 🔒 |

🔒 = needs the `x-host-token` header once a PIN is set. `/api/next` is 🔒 too, and `/api/remove` lets a host remove any song.

Guest IDs are never sent back to clients, so a guest can't see another guest's ID and pretend to be them to remove their songs.

## Limitations

- State is **in memory** — it resets when the server restarts, and it needs a single long-running
  Node process (`next start`), not serverless hosting like Vercel.
- Until a host PIN is set, anyone on the network can use the host controls. Whoever sets the first PIN wins, so set it on the TV before guests arrive.
- Guest IDs live in `localStorage`, so someone determined could clear it (or use incognito) to vote twice.
