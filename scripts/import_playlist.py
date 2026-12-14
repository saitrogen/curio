#!/usr/bin/env python3
"""Import public YouTube video metadata without downloading media or using credentials."""

from __future__ import annotations

import argparse
import os
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import parse_qs, urlsplit, urlencode, unquote
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
IMPORTS_PATH = ROOT / "app" / "imports.json"
CATALOG_PATH = ROOT / "app" / "catalog.js"
COURSE_PATH = ROOT / "courses.json"
VIDEO_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
PLAYLIST_ID_RE = re.compile(r"^[A-Za-z0-9_-]{10,80}$")
ALLOWED_HOSTS = {"youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"}
MAX_URLS = 100
CHANNEL_UPLOAD_LIMIT = 8
CHANNEL_ID_RE = re.compile(r"^UC[A-Za-z0-9_-]{22}$")
HANDLE_RE = re.compile(r"^@[\w.-]{3,30}$")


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
    path_parts = unquote(parts.path).strip("/").split("/")
    channel_parts = path_parts[:-1] if path_parts[-1] in {"videos", "shorts", "featured"} else path_parts
    if len(channel_parts) == 1 and HANDLE_RE.fullmatch(channel_parts[0]):
        return "channel", f"https://www.youtube.com/{path_parts[0]}", False
    if len(channel_parts) == 2 and channel_parts[0] == "channel" and CHANNEL_ID_RE.fullmatch(channel_parts[1]):
        return "channel", f"https://www.youtube.com/channel/{path_parts[1]}", False
    if len(path_parts) == 2 and path_parts[0] in {"shorts", "embed", "live"}:
        video_id = path_parts[1]
        explicit_shorts = path_parts[0] == "shorts"
    if not VIDEO_ID_RE.fullmatch(video_id):
        raise ImportError("URL must identify a YouTube video, playlist, or channel")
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


def _api_request(endpoint: str, params: dict, api_key: str) -> dict:
    """Call Data API v3 and keep credentials out of errors and logs."""
    query = urlencode({**params, "key": api_key})
    request_url = f"https://www.googleapis.com/youtube/v3/{endpoint}?{query}"
    try:
        with urlopen(request_url, timeout=20) as response:
            payload = json.load(response)
    except Exception as exc:
        # urllib exceptions can contain the full URL, including the API key.
        status = getattr(exc, "code", None)
        suffix = f" (HTTP {status})" if isinstance(status, int) else ""
        raise ImportError(f"YouTube Data API request failed{suffix}") from None
    if not isinstance(payload, dict):
        raise ImportError("YouTube Data API returned an invalid response")
    if "error" in payload:
        code = payload.get("error", {}).get("code") if isinstance(payload["error"], dict) else None
        suffix = f" (HTTP {code})" if isinstance(code, int) else ""
        raise ImportError(f"YouTube Data API request failed{suffix}")
    return payload


def _duration_seconds(value: str) -> int:
    """Parse a YouTube ISO 8601 duration into whole seconds."""
    match = re.fullmatch(
        r"P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?", value
    )
    if not match or not any(match.groups()):
        raise ImportError("YouTube Data API returned an invalid video duration")
    days, hours, minutes, seconds = match.groups()
    return int(float(days or 0) * 86400 + float(hours or 0) * 3600 + float(minutes or 0) * 60 + float(seconds or 0))


def _api_playlist_lessons(playlist_id: str, topic: str, api_key: str, limit: int | None = None) -> list[dict]:
    """Fetch playlist pages, then hydrate accessible video details in batches."""
    ids = []
    page_token = None
    seen_tokens = set()
    while True:
        params = {"part": "snippet,contentDetails", "playlistId": playlist_id, "maxResults": min(50, limit) if limit is not None else 50}
        if page_token:
            params["pageToken"] = page_token
        page = _api_request("playlistItems", params, api_key)
        items = page.get("items", [])
        if not isinstance(items, list):
            raise ImportError("YouTube Data API returned an invalid playlist page")
        for item in items:
            if not isinstance(item, dict):
                continue
            resource = item.get("contentDetails", {}).get("videoId") if isinstance(item.get("contentDetails"), dict) else None
            if resource is None and isinstance(item.get("snippet"), dict):
                rid = item["snippet"].get("resourceId")
                resource = rid.get("videoId") if isinstance(rid, dict) else None
            if isinstance(resource, str) and VIDEO_ID_RE.fullmatch(resource):
                ids.append(resource)
        if limit is not None and len(ids) >= limit:
            ids = ids[:limit]
            break
        page_token = page.get("nextPageToken")
        if not page_token:
            break
        if not isinstance(page_token, str) or page_token in seen_tokens:
            raise ImportError("YouTube Data API returned an invalid pagination token")
        seen_tokens.add(page_token)
    ids = list(dict.fromkeys(ids))
    if not ids:
        raise ImportError("Playlist contains no readable videos")

    lessons = []
    for start in range(0, len(ids), 50):
        batch_ids = ids[start:start + 50]
        response = _api_request("videos", {
            "part": "snippet,contentDetails,status", "id": ",".join(batch_ids),
        }, api_key)
        videos = response.get("items", [])
        if not isinstance(videos, list):
            raise ImportError("YouTube Data API returned invalid video details")
        for video in videos:
            if not isinstance(video, dict):
                continue
            status = video.get("status", {})
            snippet = video.get("snippet", {})
            details = video.get("contentDetails", {})
            if not isinstance(status, dict) or not isinstance(snippet, dict) or not isinstance(details, dict):
                continue
            # Unavailable/private/deleted items often do not appear in videos.list at all.
            if (status.get("privacyStatus") not in {"public", "unlisted"}
                    or status.get("embeddable") is False
                    or (limit is not None and (status.get("privacyStatus") != "public"
                        or snippet.get("liveBroadcastContent") in {"upcoming", "live"}))):
                continue
            video_id = video.get("id")
            title = snippet.get("title")
            channel = snippet.get("channelTitle")
            if not isinstance(video_id, str) or video_id not in batch_ids:
                continue
            if not isinstance(title, str) or not title.strip() or title in {"[Private video]", "[Deleted video]"}:
                continue
            if not isinstance(channel, str) or not channel.strip():
                continue
            duration = details.get("duration")
            seconds = _duration_seconds(duration) if isinstance(duration, str) else None
            description = _description(snippet.get("description"))
            lessons.append({
                "id": video_id,
                "title": title.strip(),
                "channel": channel.strip(),
                **_channel_metadata(snippet.get("channelId")),
                **({"description": description} if description else {}),
                "seconds": seconds,
                "topic": topic,
                "short": seconds is not None and seconds <= 180,
            })
    by_id = {lesson["id"]: lesson for lesson in lessons}
    return [by_id[video_id] for video_id in ids if video_id in by_id]


def _api_channel_lessons(url: str, topic: str, api_key: str) -> list[dict]:
    key = url.rsplit("/", 1)[-1]
    response = _api_request("channels", {
        "part": "contentDetails", "forHandle" if key.startswith("@") else "id": key,
    }, api_key)
    items = response.get("items", [])
    if not isinstance(items, list) or len(items) != 1:
        raise ImportError("YouTube channel could not be resolved")
    details = items[0].get("contentDetails", {}).get("relatedPlaylists", {})
    playlist = details.get("uploads")
    if not isinstance(playlist, str) or not PLAYLIST_ID_RE.fullmatch(playlist):
        raise ImportError("YouTube channel does not have a readable uploads playlist")
    return _api_playlist_lessons(playlist, topic, api_key, limit=CHANNEL_UPLOAD_LIMIT)


def _channel_metadata(channel_id: object) -> dict:
    if isinstance(channel_id, str) and CHANNEL_ID_RE.fullmatch(channel_id):
        return {"channel_id": channel_id}
    return {}


def _api_video_lesson(video_id: str, topic: str, api_key: str, explicit_shorts: bool = False) -> dict:
    response = _api_request("videos", {
        "part": "snippet,contentDetails,status", "id": video_id,
    }, api_key)
    videos = response.get("items", [])
    if not isinstance(videos, list) or not videos:
        raise ImportError(f"Video {video_id} is unavailable through YouTube Data API")
    video = videos[0]
    snippet, details, status = video.get("snippet", {}), video.get("contentDetails", {}), video.get("status", {})
    if (not all(isinstance(part, dict) for part in (snippet, details, status))
            or status.get("privacyStatus") not in {"public", "unlisted"}
            or status.get("embeddable") is False):
        raise ImportError(f"Video {video_id} is unavailable through YouTube Data API")
    duration = details.get("duration")
    seconds = _duration_seconds(duration) if isinstance(duration, str) else None
    info = {"id": video_id, "title": snippet.get("title"), "channel": snippet.get("channelTitle"), "channel_id": snippet.get("channelId"), "duration": seconds, "description": snippet.get("description")}
    return _lesson(info, topic, explicit_shorts)


def _description(value: object) -> str:
    if not isinstance(value, str):
        return ""
    cleaned = value.strip()
    return cleaned if len(cleaned) <= 600 else cleaned[:599].rstrip() + "…"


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
    description = _description(info.get("description"))
    return {
        "id": video_id,
        **({"description": description} if description else {}),
        "title": title.strip(),
        "channel": channel.strip(),
        **_channel_metadata(info.get("channel_id")),
        "seconds": seconds,
        "topic": topic,
        "short": bool(explicit_shorts or (seconds is not None and seconds <= 180)),
    }


def import_lessons(topic: str, playlist_url: str = "", video_urls: str = "", api_key: str | None = None, collection: str | None = None) -> list[dict]:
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
        if kind == "channel":
            if not api_key:
                raise ImportError("Channel import requires the YouTube Data API key")
            candidates = _api_channel_lessons(canonical, topic, api_key)
        elif kind != "playlist":
            raise ImportError("Expected a YouTube playlist or channel URL")
        elif api_key:
            playlist_id = parse_qs(urlsplit(canonical).query).get("list", [""])[0]
            candidates = _api_playlist_lessons(playlist_id, topic, api_key)
        else:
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
                raise ImportError("Playlist or channel links cannot be mixed with video URLs")
            if api_key:
                video_id = parse_qs(urlsplit(canonical).query)["v"][0]
                candidates.append(_api_video_lesson(video_id, topic, api_key, explicit_shorts))
            else:
                candidates.append(_lesson(_run_ytdlp(canonical), topic, explicit_shorts))

    existing = _load_imports()
    by_id = {row["id"]: row for row in existing}
    builtin = _catalog_ids()
    added = []
    for position, row in enumerate(candidates):
        video_id = row["id"]
        if video_id in builtin:
            continue
        if video_id not in by_id:
            added.append(row)
            by_id[video_id] = row
        if collection:
            by_id[video_id].setdefault("playlists", {}).setdefault(collection, position)
    if added or collection:
        IMPORTS_PATH.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=IMPORTS_PATH.parent, delete=False) as handle:
            json.dump(list(by_id.values()), handle, ensure_ascii=False, indent=2)
            handle.write("\n")
            temp_path = Path(handle.name)
        temp_path.replace(IMPORTS_PATH)
    return added


def sync(source: Path = ROOT / "playlists.txt") -> int:
    """Build a fresh catalog, leaving the last successful sync intact on failure."""
    global IMPORTS_PATH
    target = IMPORTS_PATH
    api_key = os.environ.get("YOUTUBE_API_KEY", "").strip() or None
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
                    if kind in {"playlist", "channel"}:
                        import_lessons(topic, playlist_url=link, api_key=api_key)
                    else:
                        import_lessons(topic, video_urls=link, api_key=api_key)
                except ImportError as exc:
                    raise ImportError(f"playlists.txt line {number}: {exc}") from exc
            if source == ROOT / "playlists.txt" and COURSE_PATH.exists():
                for course in json.loads(COURSE_PATH.read_text(encoding="utf-8")):
                    kind, canonical, _ = validate_url(course["url"])
                    if kind != "playlist":
                        raise ImportError(f"Expected a playlist URL for {course['title']}")
                    key = parse_qs(urlsplit(canonical).query)["list"][0]
                    try:
                        import_lessons(course["topic"], playlist_url=canonical, api_key=api_key, collection=key)
                    except ImportError as exc:
                        raise ImportError(f"Course {course['title']}: {exc}") from exc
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
