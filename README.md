<div align="center">

# 🎵 Moodshelf

**A mood-first music organizer.** It learns how your songs _feel_ — from lyrics, crowd tags, genre, and your own listening behavior — and turns that into playlists.

Lightweight · fast · private · local-first · open source.

</div>

---

Most music apps sort by artist, album, or genre. Moodshelf sorts by **mood** — the thing you actually reach for ("something chill", "something to focus to"). It reads your existing library, scores each song across twelve moods with a transparent confidence and a plain-language reason, lets you correct anything in one tap, and writes the results back as real playlists.

It runs entirely on your machine. Nothing about your library leaves your computer unless _you_ turn on an optional cloud feature with your own API key.

<div align="center">
<img src="docs/screenshots/library.png" alt="The Library view — songs grouped onto mood shelves with confidence and a reason for each" width="80%" />
</div>

## Features

- **Multi-signal mood engine.** Each song is scored by fusing four independent signals — **lyrics**, **crowd tags**, **genre**, and your **listening behavior** (plays/skips). No single signal can dominate, so the result is robust.
- **Confidence & rationale, always.** Every placement shows how sure it is and _why_ ("Tagged mellow, rainy · lyrics mention rain · genre Indie"). Low-confidence songs go to a Review queue instead of being filed wrong.
- **You're always right.** One tap in Review reassigns a song, and your choice always wins over the engine. In a hurry? **Accept all best guesses** confirms every pending suggestion at once (your manual picks stay untouched).
- **Twelve mood shelves + rich custom shelves.** The twelve moods (Happy, Playful, Confident, Energetic, Romantic, Chill, Dreamy, Focus, Nostalgic, Sad, Dark, Angry) plus your own shelves built from AND-ed conditions — not just the top mood, but **secondary mood strength** ("has some _confident_ energy") and the two AI axes, **positivity (valence)** and **energy**. One analysis gives every song a full vector, so new shelves fill instantly with no re-run.
- **One-click context presets.** Ready-made shelves — Motivation, Party, Feel-Good, Rainy Day, Wind Down, Focus Flow — built from that depth, added in a single click.
- **Tunable auto-sort.** A Strict → Balanced → Adventurous control in Settings decides how confident a guess must be to auto-shelve vs. wait in Review — so you choose how big the Review pile is.
- **Playlists with a preview.** See exactly what will be added/removed, confirm once, then it writes. Export any shelf as a portable **`.m3u`** file.
- **New-songs inbox.** New tracks land in an inbox to be sorted on your terms — never silently auto-filed.
- **Apple Music (this Mac).** Reads your local Music.app library (incl. play counts) and writes mood playlists back — all via local automation, macOS only.
- **Signal enrichment.** Fetches lyrics from [LRCLIB](https://lrclib.net) (free, no key) — and, optionally, crowd tags from [Last.fm](https://www.last.fm) (now requires a paid Last.fm Pro account) — to make moods accurate on real libraries.
- **Optional AI, local by default.** Point it at a local [Ollama](https://ollama.com) model to read lyrics for a nuanced read — or bring your own cloud API key. Entirely optional; the engine works great with no AI at all.
- **Beautiful in light & dark**, keyboard-accessible, and quick even at thousands of songs.

<div align="center">
<img src="docs/screenshots/review.png" alt="The Review queue — one-tap mood correction with the engine's reasoning" width="49%" />
<img src="docs/screenshots/playlists.png" alt="The Playlists view — a preview diff before anything is written" width="49%" />
</div>

## Requirements

- **[Node.js](https://nodejs.org) 22 or newer** (and npm, which ships with it).
- A **C toolchain** for the native SQLite module (`better-sqlite3`). Most systems already have one; prebuilt binaries cover common platforms, so you usually need nothing extra. If install complains, see [Troubleshooting](#troubleshooting).
- **Optional:** macOS (for the Apple Music adapter), [Ollama](https://ollama.com) (for local AI). Crowd tags via [Last.fm](https://www.last.fm/api) now require a paid **Last.fm Pro** account — genuinely optional; lyrics + local AI already cover mood.

## Quick start (demo, ~2 minutes)

Try the whole app on a built-in demo library of ~200 invented songs — **no accounts, no music library needed.**

```bash
# 1. Clone and enter
git clone https://github.com/mehul-singhal/moodshelf.git
cd moodshelf

# 2. Install dependencies
npm install

# 3. Load + analyze the demo library
npm run seed:demo
npm run analyze:demo

# 4. Run it
npm run dev
```

Open the URL it prints (usually **http://localhost:5173**). You'll land on the Library with songs already sorted onto mood shelves. Explore Categories, Review, and Playlists — everything works on the demo data.

## Using your own library (macOS)

Moodshelf reads your real **Apple Music / Music.app** library locally on a Mac:

1. Start the app (`npm run dev`) and open **Settings → Sources**.
2. Click **Connect & sync** next to _Apple Music (this Mac)_. The first time, macOS asks permission for Moodshelf's Node process to control Music — click **OK**. _(Nothing leaves your machine.)_
3. **Settings → Enrich signals → Enrich songs** to fetch lyrics (free, no account). This makes the mood sort far more accurate. (Crowd tags via Last.fm are optional and now require a paid Last.fm Pro account — safe to skip.)
4. Go to **Library** and click **Analyze**. Your songs are sorted; anything uncertain waits in **Review** (clear it one tap at a time, or **Accept all best guesses**). Tune how much lands in Review under **Settings → Auto-sort**.
5. Open **Categories** for deeper shelves: add a one-click **Quick shelf** (Motivation, Party, Rainy Day, …), or build your own from conditions like _has mood Confident ≥ 0.4_ and _energy ≥ 0.6_. They fill instantly — no re-analysis.
6. Open **Playlists**, review the preview, and either **Export `.m3u`** or **Push to Apple Music** to create real playlists (named `Moodshelf – <mood>`, so your own playlists are never touched).

## Optional: local AI

For a deeper, lyric-aware read:

1. Install [Ollama](https://ollama.com) and start it.
2. In **Settings → Local AI**, pick a recommended model (e.g. **Llama 3.2 3B**) and click **Download** — Moodshelf pulls it with a progress bar, no terminal needed.
3. Click **Use**. Analysis now blends the model's reading in as one more signal. It stays on your machine; a paid cloud model is only ever used if you add your own API key.

## Configuration

| Variable        | Default             | Purpose                                |
| --------------- | ------------------- | -------------------------------------- |
| `DATABASE_PATH` | `data/moodshelf.db` | Where the local SQLite database lives. |

Your Last.fm key and AI settings are configured in the app (**Settings**) and stored locally in the database — never in code or in the repo.

## Development

```bash
npm run dev        # start the dev server
npm run check      # type-check (svelte-check)
npm run lint       # prettier + eslint
npm run format     # auto-format
npm run test:unit  # unit tests (vitest)
npm run build      # production build (adapter-node)
npm run preview    # preview the production build
```

### Architecture

- **[SvelteKit](https://svelte.dev) 5 + TypeScript**, server-rendered, `adapter-node` for production.
- **SQLite** (`better-sqlite3`) behind a hand-written **repository layer** — the one seam to the database, so the storage engine is swappable.
- **Mood engine:** pluggable `MoodSignalProvider`s produce weighted evidence that a `fuseMood()` step combines into per-mood scores + confidence. Precedence is **manual > rule > signal**.
- **Providers:** every music source implements one `MusicProvider` interface and declares its **capabilities**, so the UI only offers what a source actually supports.

```
src/lib/server/
  db/            schema, migrations, repositories
  mood/          signals, fusion, analysis
  ai/            Ollama + OpenAI-compatible model adapters
  providers/     demo, mac (Apple Music)
  enrich.ts      LRCLIB + Last.fm enrichment
  playlists.ts   diff planner + safe writer
```

## Privacy

Moodshelf is **local-first**. Your library, scores, and settings stay in a SQLite file on your machine. The only outbound requests are ones you opt into: LRCLIB (song title/artist for lyrics), Last.fm (song title/artist for tags), and — only if you enable it — your chosen AI provider (lyric text + title/artist). Each is disclosed in the app before use.

## Roadmap

Planned but not yet in the app:

- **YouTube Music** — deferred. A `ytmusicapi` adapter was prototyped, but YouTube's internal API no longer accepts OAuth tokens, and its cookie-based auth is too clunky to ship. Parked until a viable auth path exists.
- **Apple Music API** — for non-Mac (e.g. Windows) users; needs a paid Apple Developer membership + MusicKit.
- **Spotify** — manual-only by policy (no auto-sort/AI), behind a flag.

## Troubleshooting

- **`better-sqlite3` fails to install / build.** You need a C toolchain: on macOS run `xcode-select --install`; on Debian/Ubuntu `sudo apt install build-essential python3`; on Windows install the "Desktop development with C++" workload. Then `npm install` again.
- **macOS: "Music got an error" / no songs after Connect.** Grant permission when prompted, or enable it under **System Settings → Privacy & Security → Automation**.
- **Nothing sorts confidently on a real library.** Run **Enrich signals** first — genre alone is a weak signal; lyrics and tags are what make the mood read accurate.

## Contributing

Issues and pull requests are welcome. Please run `npm run check && npm run lint && npm run test:unit` before opening a PR.

## License

[MIT](LICENSE) © Mehul Singhal
