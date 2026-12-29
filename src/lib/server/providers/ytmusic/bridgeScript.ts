/**
 * The ytmusicapi bridge, embedded as a string and run via `python3 -c` so there's no
 * separate .py file to bundle/ship — robust in both dev and the adapter-node build.
 *
 * Reads one JSON request on stdin, prints one JSON response on stdout, so the user's
 * YouTube Music auth travels through a pipe and never touches disk. Local-only.
 */
export const PYTHON_BRIDGE = String.raw`
import sys, json

def main():
    try:
        req = json.load(sys.stdin)
    except Exception as e:
        print(json.dumps({"error": "bad request: %s" % e})); return 1

    command = req.get("command")
    try:
        import ytmusicapi
        from ytmusicapi import YTMusic
    except Exception:
        print(json.dumps({"error": "ytmusicapi is not installed. Run: pip install ytmusicapi"})); return 1

    if command == "probe":
        print(json.dumps({"ok": True, "version": ytmusicapi.__version__})); return 0

    auth = req.get("auth")
    if not auth:
        print(json.dumps({"error": "not authenticated - connect YouTube Music first"})); return 1
    try:
        yt = YTMusic(auth=auth)
    except Exception as e:
        print(json.dumps({"error": "auth failed: %s" % e})); return 1

    try:
        if command == "list":
            tracks = []
            for s in yt.get_library_songs(limit=100000):
                artists = s.get("artists") or []
                tracks.append({
                    "providerTrackId": s.get("videoId"),
                    "title": s.get("title"),
                    "artist": ", ".join(a.get("name", "") for a in artists) or None,
                    "album": (s.get("album") or {}).get("name"),
                    "durationSec": s.get("duration_seconds"),
                })
            tracks = [t for t in tracks if t["providerTrackId"] and t["title"]]
            print(json.dumps({"ok": True, "tracks": tracks})); return 0
        if command == "create":
            name = req.get("name") or "Moodshelf"
            video_ids = [v for v in (req.get("videoIds") or []) if v]
            pid = yt.create_playlist(name, "Created by Moodshelf")
            if video_ids:
                yt.add_playlist_items(pid, video_ids, duplicates=False)
            print(json.dumps({"ok": True, "playlistId": pid, "count": len(video_ids)})); return 0
        print(json.dumps({"error": "unknown command: %s" % command})); return 1
    except Exception as e:
        print(json.dumps({"error": str(e)})); return 1

sys.exit(main())
`;
