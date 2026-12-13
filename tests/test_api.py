import io
import json
import os
import tempfile
import unittest
from pathlib import Path
from contextlib import closing
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

import scripts.import_playlist as importer


def response(data):
    return closing(io.BytesIO(json.dumps(data).encode()))


class DataApiTests(unittest.TestCase):
    def test_channel_url_resolves_uploads_and_caps_video_lookup(self):
        kind, canonical, _ = importer.validate_url("https://www.youtube.com/@Teacher/videos?view=0")
        self.assertEqual((kind, canonical), ("channel", "https://www.youtube.com/@Teacher"))

        def api_reply(endpoint, params, key):
            if endpoint == "channels":
                self.assertEqual(params["forHandle"], "@Teacher")
                return {"items": [{"contentDetails": {"relatedPlaylists": {"uploads": "UUabcdefgh1234567890ABCD"}}}]}
            if endpoint == "playlistItems":
                self.assertEqual(params["maxResults"], 8)
                return {"items": [{"contentDetails": {"videoId": f"{n:011d}"}} for n in range(12)],
                        "nextPageToken": "more"}
            self.assertEqual(endpoint, "videos")
            ids = params["id"].split(",")
            self.assertEqual(len(ids), 8)
            return {"items": [
                {"id": vid, "snippet": {"title": "Lesson", "channelTitle": "Teacher",
                    "channelId": "UCabcdefgh1234567890ABCD",
                    "liveBroadcastContent": "upcoming" if index == 1 else "none"},
                 "contentDetails": {"duration": "PT5M"},
                 "status": {"privacyStatus": "unlisted" if index == 2 else "public", "embeddable": True}}
                for index, vid in enumerate(ids)
            ]}

        with patch.object(importer, "_api_request", side_effect=api_reply) as api:
            lessons = importer._api_channel_lessons(canonical, "Science", "key")
        self.assertEqual(api.call_count, 3)
        self.assertEqual(len(lessons), 6)
        self.assertEqual(lessons[0]["channel_id"], "UCabcdefgh1234567890ABCD")

    def test_api_playlist_paginates_batches_and_excludes_unavailable(self):
        ids = [f"{n:011d}" for n in range(1, 52)]
        page1 = {"items": [{"contentDetails": {"videoId": vid}} for vid in ids[:50]], "nextPageToken": "next"}
        page2 = {"items": [{"contentDetails": {"videoId": ids[50]}}]}

        def video(vid, privacy="public", duration="PT3M1S", embeddable=True):
            return {"id": vid, "snippet": {"title": f"Lesson {vid}", "channelTitle": "Teacher"},
                    "contentDetails": {"duration": duration},
                    "status": {"privacyStatus": privacy, "embeddable": embeddable}}

        batch1 = {"items": [video(ids[0], duration="PT3M"), video(ids[1], "private"), video(ids[2], embeddable=False)]}
        batch2 = {"items": [video(ids[50], duration="PT0S")]}
        with patch.object(importer, "urlopen", side_effect=[response(page1), response(page2), response(batch1), response(batch2)]) as open_url:
            lessons = importer._api_playlist_lessons("PL1234567890", "Biology", "secret-key")

        self.assertEqual([row["id"] for row in lessons], [ids[0], ids[50]])
        self.assertEqual(lessons[0]["seconds"], 180)
        self.assertTrue(lessons[0]["short"])
        self.assertEqual(lessons[1]["seconds"], 0)
        self.assertTrue(lessons[1]["short"])
        calls = [urlsplit(call.args[0]) for call in open_url.call_args_list]
        self.assertEqual([call.path.rsplit("/", 1)[-1] for call in calls], ["playlistItems", "playlistItems", "videos", "videos"])
        self.assertEqual(parse_qs(calls[0].query)["key"], ["secret-key"])
        self.assertEqual(len(parse_qs(calls[2].query)["id"][0].split(",")), 50)
        self.assertNotIn("maxResults", parse_qs(calls[2].query))

    def test_api_mode_accepts_more_than_100_playlist_items(self):
        ids = [f"{n:011d}" for n in range(1, 102)]
        pages = [{"items": [{"contentDetails": {"videoId": vid}} for vid in ids[start:start + 50]],
                  **({"nextPageToken": str(start + 50)} if start + 50 < len(ids) else {})}
                 for start in range(0, len(ids), 50)]
        video_pages = [{"items": [{"id": vid, "snippet": {"title": "Lesson", "channelTitle": "Teacher"},
                                    "contentDetails": {"duration": "PT4M"},
                                    "status": {"privacyStatus": "public", "embeddable": True}}
                                   for vid in ids[start:start + 50]]}
                       for start in range(0, len(ids), 50)]
        with patch.object(importer, "_api_request", side_effect=pages + video_pages):
            lessons = importer._api_playlist_lessons("PL1234567890", "Geography", "key")
        self.assertEqual(len(lessons), 101)

    def test_api_error_does_not_expose_key(self):
        with patch.object(importer, "urlopen", side_effect=OSError("request failed: https://example/?key=secret-key")):
            with self.assertRaises(importer.ImportError) as caught:
                importer._api_request("videos", {"id": "123"}, "secret-key")
        self.assertNotIn("secret-key", str(caught.exception))
        self.assertNotIn("example", str(caught.exception))

    def test_api_video_rejects_unavailable_and_parses_duration(self):
        self.assertEqual(importer._duration_seconds("P1DT2H3M4.9S"), 93784)
        with patch.object(importer, "_api_request", return_value={"items": []}):
            with self.assertRaisesRegex(importer.ImportError, "unavailable"):
                importer._api_video_lesson("12345678901", "Math", "key")

    def test_sync_uses_data_api_when_key_is_configured(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            playlist_file = root / "playlists.txt"
            imports_file = root / "app" / "imports.json"
            imports_file.parent.mkdir()
            playlist_file.write_text("Biology | https://youtube.com/playlist?list=PL1234567890\n", encoding="utf-8")
            lesson = {"id": "12345678901", "title": "Lesson", "channel": "Teacher", "seconds": 90,
                      "topic": "Biology", "short": True}
            with patch.object(importer, "IMPORTS_PATH", imports_file), \
                    patch.dict(os.environ, {"YOUTUBE_API_KEY": "test-key"}), \
                    patch.object(importer, "_api_playlist_lessons", return_value=[lesson]) as api_call, \
                    patch.object(importer, "_run_ytdlp", side_effect=AssertionError("fallback used")):
                self.assertEqual(importer.sync(playlist_file), 1)
            api_call.assert_called_once_with("PL1234567890", "Biology", "test-key")


if __name__ == "__main__":
    unittest.main()
