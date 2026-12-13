import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import scripts.import_playlist as importer


class ImportPlaylistTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        root = Path(self.temp.name)
        self.imports = root / "app" / "imports.json"
        self.catalog = root / "app" / "catalog.js"
        self.imports.parent.mkdir(parents=True)
        self.catalog.write_text('["AAAAAAAAAAA","Known",\n', encoding="utf-8")
        self.patches = [
            patch.object(importer, "IMPORTS_PATH", self.imports),
            patch.object(importer, "CATALOG_PATH", self.catalog),
        ]
        for p in self.patches:
            p.start()

    def tearDown(self):
        for p in self.patches:
            p.stop()
        self.temp.cleanup()

    def test_url_validation_canonicalizes_video_and_short(self):
        self.assertEqual(importer.validate_url("https://youtu.be/BBBBBBBBBBB?t=9"),
                         ("video", "https://www.youtube.com/watch?v=BBBBBBBBBBB", False))
        self.assertTrue(importer.validate_url("https://youtube.com/shorts/CCCCCCCCCCC")[2])

    def test_rejects_hosts_credentials_and_malformed_ids(self):
        for url in ("http://youtube.com/watch?v=BBBBBBBBBBB",
                    "https://youtube.com.evil.test/watch?v=BBBBBBBBBBB",
                    "https://user@youtube.com/watch?v=BBBBBBBBBBB",
                    "https://youtube.com/watch?v=bad"):
            with self.subTest(url=url), self.assertRaises(importer.ImportError):
                importer.validate_url(url)

    @patch.object(importer, "_run_ytdlp")
    def test_video_import_shape_duration_short_and_dedup(self, metadata):
        metadata.return_value = {"id": "BBBBBBBBBBB", "title": "Lesson", "channel": "Teacher", "duration": 180}
        added = importer.import_lessons("Biology", video_urls="https://youtube.com/watch?v=BBBBBBBBBBB\nhttps://youtu.be/BBBBBBBBBBB")
        self.assertEqual(len(added), 1)
        self.assertEqual(added[0], {"id": "BBBBBBBBBBB", "title": "Lesson", "channel": "Teacher", "seconds": 180, "topic": "Biology", "short": True})
        self.assertEqual(json.loads(self.imports.read_text()), added)
        self.assertEqual(metadata.call_count, 2)

    @patch.object(importer, "_run_ytdlp")
    def test_skips_catalog_and_existing_import_ids(self, metadata):
        self.imports.write_text(json.dumps([{"id": "DDDDDDDDDDD", "title": "Old", "channel": "C", "seconds": None, "topic": "X", "short": False}]))
        metadata.return_value = {"entries": [
            {"id": "AAAAAAAAAAA", "title": "Known", "channel": "C", "duration": 30},
            {"id": "DDDDDDDDDDD", "title": "Old", "channel": "C", "duration": 60},
            {"id": "EEEEEEEEEEE", "title": "New", "channel": "C", "duration": None},
        ]}
        added = importer.import_lessons("History", playlist_url="https://youtube.com/playlist?list=PL1234567890")
        self.assertEqual([row["id"] for row in added], ["EEEEEEEEEEE"])
        self.assertIsNone(added[0]["seconds"])
        self.assertFalse(added[0]["short"])
        self.assertEqual(len(json.loads(self.imports.read_text())), 2)

    def test_rejects_invalid_input_combinations_and_topics(self):
        for args in (("", "", ""), ("X", "https://youtube.com/playlist?list=PL1234567890", "https://youtu.be/BBBBBBBBBBB"), ("\n", "", "https://youtu.be/BBBBBBBBBBB")):
            with self.subTest(args=args), self.assertRaises(importer.ImportError):
                importer.import_lessons(args[0], args[1], args[2])


if __name__ == "__main__":
    unittest.main()
