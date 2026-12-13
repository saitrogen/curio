#!/usr/bin/env python3
"""Import public YouTube video metadata without downloading media or using credentials."""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import parse_qs, urlsplit, urlencode
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
IMPORTS_PATH = ROOT / "app" / "imports.json"
CATALOG_PATH = ROOT / "app" / "catalog.js"
VIDEO_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
PLAYLIST_ID_RE = re.compile(r"^[A-Za-z0-9_-]{10,80}$")
ALLOWED_HOSTS = {"youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"}
MAX_URLS = 100


class ImportError(ValueError):
    pass


def validate_url(value: str) -> tuple[str, str, bool]:
    """Return (kind, canonical yt-dlp URL, explicit_shorts) for a supported URL."""
    if not isinstance(value, str) or len(value) > 2048 or any(ord(c) < 32 for c in value):
        raise ImportError("URL is empty, too long, or contains control characters")
    try:
        parts = urlsplit(value.strip())
        port = parts.port
    except ValueError as exc:
        raise ImportError("Malformed YouTube URL") from exc
    if parts.scheme != "https" or parts.hostname not in ALLOWED_HOSTS or parts.username or parts.password or port:
        raise ImportError("Only HTTPS YouTube URLs are accepted")
    query = parse_qs(parts.query, keep_blank_values=True)
    if parts.hostname == "youtu.be":
        video_id = parts.path.strip("/").split("/")[0]
        if not VIDEO_ID_RE.fullmatch(video_id):
            raise ImportError("Invalid youtu.be video ID")
        return "video", f"https://www.youtube.com/watch?v={video_id}", False

    if parts.path == "/playlist":
        playlist_ids = query.get("list", [])
        if len(playlist_ids) != 1 or not PLAYLIST_ID_RE.fullmatch(playlist_ids[0]):
            raise ImportError("Playlist URL must contain one valid list ID")
        return "playlist", f"https://www.youtube.com/playlist?list={playlist_ids[0]}", False

    video_id = query.get("v", [""])[0] if parts.path == "/watch" else ""
    explicit_shorts = False
    path_parts = parts.path.strip("/").split("/")
    if len(path_parts) == 2 and path_parts[0] in {"shorts", "embed", "live"}:
        video_id = path_parts[1]
        explicit_shorts = path_parts[0] == "shorts"
    if not VIDEO_ID_RE.fullmatch(video_id):
        raise ImportError("URL must identify one YouTube video or Shorts video")
    return "video", f"https://www.youtube.com/watch?v={video_id}", explicit_shorts


def _run_ytdlp(url: str) -> dict:
    command = [
        sys.executable, "-m", "yt_dlp", "--ignore-config",
        "--no-cache-dir", "--no-warnings", "--skip-download", "--dump-single-json", url,
    ]
    if "/playlist?" in url:
        command.insert(-1, "--flat-playlist")
    else:
        command.insert(-1, "--ignore-no-formats-error")
    try:
        result = subprocess.run(command, check=True, capture_output=True, text=True, timeout=180)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError) as exc:
        raise ImportError(f"yt-dlp could not read metadata for {url}") from exc
    try:
        return json.loads(result.stdout)
    except json.JSONDecodeError as exc:
        raise ImportError("yt-dlp returned invalid JSON metadata") from exc


def _catalog_ids() -> set[str]:
    text = CATALOG_PATH.read_text(encoding="utf-8")
    # Catalog rows begin with a video ID string as their first array member.
    return set(re.findall(r'^\s*\["([A-Za-z0-9_-]{11})"\s*,', text, re.MULTILINE))


def _load_imports() -> list[dict]:
    try:
        data = json.loads(IMPORTS_PATH.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return []
    except (json.JSONDecodeError, OSError) as exc:
        raise ImportError("app/imports.json is not valid JSON") from exc
    if not isinstance(data, list):
        raise ImportError("app/imports.json must contain a JSON array")
    for row in data:
        if not isinstance(row, dict) or not VIDEO_ID_RE.fullmatch(str(row.get("id", ""))):
            raise ImportError("app/imports.json contains an invalid row")
    return data


def _author(video_id: str) -> str:
    # Some flat playlist responses omit the individual channel name.
    query = urlencode({"url": f"https://www.youtube.com/watch?v={video_id}", "format": "json"})
    try:
        with urlopen("https://www.youtube.com/oembed?" + query, timeout=5) as response:
            name = json.load(response).get("author_name")
            if isinstance(name, str) and 0 < len(name.strip()) <= 200:
                return name.strip()
    except (OSError, ValueError):
        pass
    return "YouTube"


def _lesson(info: dict, topic: str, explicit_shorts: bool = False) -> dict:
    video_id = info.get("id")
    title = info.get("title")
    channel = info.get("channel") or info.get("uploader")
    duration = info.get("duration")
    if not isinstance(video_id, str) or not VIDEO_ID_RE.fullmatch(video_id):
        raise ImportError("Metadata did not contain a valid YouTube video ID")
    if not isinstance(title, str) or not title.strip() or len(title) > 300:
        raise ImportError(f"Metadata for {video_id} did not contain a usable title")
    if not isinstance(channel, str) or not channel.strip() or len(channel) > 200:
        channel = _author(video_id)
    seconds = None
    if duration is not None:
        if isinstance(duration, bool) or not isinstance(duration, (int, float)) or duration < 0:
            raise ImportError(f"Metadata for {video_id} has an invalid duration")
        seconds = int(duration)
    return {
        "id": video_id,
        "title": title.strip(),
        "channel": channel.strip(),
        "seconds": seconds,
        "topic": topic,
        "short": bool(explicit_shorts or (seconds is not None and seconds <= 180)),
    }


def import_lessons(topic: str, playlist_url: str = "", video_urls: str = "") -> list[dict]:
    topic = topic.strip()
    if not topic or len(topic) > 80 or any(ord(c) < 32 for c in topic):
        raise ImportError("Topic must be 1–80 printable characters")
    playlist_url = playlist_url.strip()
    urls = [line.strip() for line in video_urls.splitlines() if line.strip()]
    if bool(playlist_url) == bool(urls):
        raise ImportError("Provide exactly one playlist URL or one or more video URLs")
    if len(urls) > MAX_URLS:
        raise ImportError(f"At most {MAX_URLS} video URLs may be imported at once")

    candidates = []
    if playlist_url:
        kind, canonical, _ = validate_url(playlist_url)
        if kind != "playlist":
            raise ImportError("playlist_url must be a YouTube playlist URL")
        info = _run_ytdlp(canonical)
        entries = info.get("entries")
        if not isinstance(entries, list) or not entries:
            raise ImportError("Playlist contains no readable videos")
        candidates = [_lesson(entry, topic) for entry in entries
                      if isinstance(entry, dict) and entry.get("availability") not in
                      {"private", "premium_only", "subscriber_only", "needs_auth"}
                      and entry.get("title") not in {"[Private video]", "[Deleted video]"}]
        if not candidates:
            raise ImportError("Playlist contains no accessible videos")
    else:
        for url in urls:
            kind, canonical, explicit_shorts = validate_url(url)
            if kind != "video":
                raise ImportError("Playlist links cannot be mixed with video URLs")
            candidates.append(_lesson(_run_ytdlp(canonical), topic, explicit_shorts))

    existing = _load_imports()
    seen = _catalog_ids() | {row["id"] for row in existing}
    added = []
    for row in candidates:
        if row["id"] not in seen:
            added.append(row)
            seen.add(row["id"])
    if added:
        IMPORTS_PATH.parent.mkdir(parents=True, exist_ok=True)
        all_rows = existing + added
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=IMPORTS_PATH.parent, delete=False) as handle:
            json.dump(all_rows, handle, ensure_ascii=False, indent=2)
            handle.write("\n")
            temp_path = Path(handle.name)
        temp_path.replace(IMPORTS_PATH)
    return added


def sync(source: Path = ROOT / "playlists.txt") -> int:
    """Build a fresh catalog, leaving the last successful sync intact on failure."""
    global IMPORTS_PATH
    target = IMPORTS_PATH
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        try:
            IMPORTS_PATH = Path(tmp) / "imports.json"
            IMPORTS_PATH.write_text("[]\n", encoding="utf-8")
            for number, line in enumerate(source.read_text(encoding="utf-8-sig").splitlines(), 1):
                line = line.strip()
                if not line or line.startswith("#"):
                    continue
                topic, sep, link = line.partition("|")
                if not sep:
                    topic, link = "Other", line
                try:
                    kind, _, _ = validate_url(link.strip())
                    if kind == "playlist":
                        import_lessons(topic, playlist_url=link)
                    else:
                        import_lessons(topic, video_urls=link)
                except ImportError as exc:
                    raise ImportError(f"playlists.txt line {number}: {exc}") from exc
            count = len(_load_imports())
            IMPORTS_PATH.replace(target)
            return count
        finally:
            IMPORTS_PATH = target


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sync", action="store_true")
    parser.add_argument("--topic", default="Other")
    parser.add_argument("--playlist-url", default="")
    parser.add_argument("--video-urls", default="")
    args = parser.parse_args(argv)
    try:
        if args.sync:
            print(f"Synced {sync()} imported lessons.")
            return 0
        added = import_lessons(args.topic, args.playlist_url, args.video_urls)
    except ImportError as exc:
        print(f"Import rejected: {exc}", file=sys.stderr)
        return 2
    print(f"Added {len(added)} lesson(s).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
