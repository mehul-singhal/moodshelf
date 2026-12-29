# Moodshelf

A mood-first music organizer. It learns how your songs _feel_ — from lyrics, crowd tags, genre, and your own listening behavior — and turns that into playlists. Lightweight, fast, private, and open source.

> Status: early development.

## Sources

- **Demo library** — ~200 invented songs, no accounts needed, so you can try the whole app immediately.
- **Apple Music (this Mac)** — reads your local Music.app library and writes playlists back (macOS only).

## Roadmap / future development

These are planned but not in the app yet:

- **YouTube Music** — deferred. The Python `ytmusicapi` adapter was prototyped, but YouTube's internal API no longer accepts OAuth tokens (every call returns HTTP 400), and the only working method (`ytmusicapi` browser-header/cookie auth) is too clunky for everyday use. Parked until OAuth is viable again or a better auth path exists.
- **Apple Music API** — deferred. Needs a paid Apple Developer membership and MusicKit; this is the path for non-Mac (e.g. Windows) users.
- **Spotify** — deferred, manual-only by policy (no auto-sort/AI), and gated behind a flag.

## License

MIT
