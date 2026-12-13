import tempfile
import unittest
from unittest.mock import patch
from pathlib import Path
import scripts.import_playlist as importer

class SyncTests(unittest.TestCase):
    def test_sync_rebuild_and_recovery(self):
        with tempfile.TemporaryDirectory() as tmp:
            src=Path(tmp)/'playlists.txt'
            dst=Path(tmp)/'imports.json'
            src.write_text('# Hello\nMath | https://youtube.com/playlist?list=PL1234567890\nhttps://youtu.be/BBBBBBBBBBB\n')
            row=dict(id='BBBBBBBBBBB',title='Lesson',channel='School',duration=45)
            with patch.object(importer,'IMPORTS_PATH',dst),patch.object(importer,'_run_ytdlp',side_effect=[{'entries':[row,{'availability':'private'}]},row]):
                self.assertEqual(importer.sync(src),1)
                previous=dst.read_bytes()
                self.assertIn(b'Math',previous)
                src.write_text('bad url')
                with self.assertRaises(importer.ImportError):
                    importer.sync(src)
                self.assertEqual(dst.read_bytes(),previous)
                src.write_text('# no subscriptions')
                self.assertEqual(importer.sync(src),0)

    @patch.object(importer, '_author', return_value='Verified creator')
    def test_missing_playlist_channel(self, lookup):
        row=importer._lesson(dict(id='BBBBBBBBBBB',title='Preview'), 'Math')
        self.assertEqual(row['channel'],'Verified creator')
        lookup.assert_called_once_with('BBBBBBBBBBB')
