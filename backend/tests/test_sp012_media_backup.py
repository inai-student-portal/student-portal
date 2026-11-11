"""SP-012: media snapshot preserves content and rejects archive/path abuse."""
from io import BytesIO
from pathlib import Path
import tarfile
import tempfile
import unittest

from scripts.media_backup import backup_media, restore_media, _verify_archive


class MediaBackupTests(unittest.TestCase):
    def test_backup_restore_and_no_overwrite(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            source = base / "uploads"
            (source / "documents").mkdir(parents=True)
            (source / "news").mkdir()
            (source / "documents" / "private.pdf").write_bytes(b"%PDF-1.4\nprivate\n%%EOF")
            (source / "news" / "image.png").write_bytes(b"public-img")
            archive = base / "media.tar.gz"
            self.assertEqual(backup_media(source, archive), 2)
            self.assertEqual(len(_verify_archive(archive)), 2)
            restored = base / "restored"
            self.assertEqual(restore_media(archive, restored), 2)
            self.assertEqual(
                (restored / "documents" / "private.pdf").read_bytes(),
                (source / "documents" / "private.pdf").read_bytes()
            )
            self.assertEqual(
                (restored / "news" / "image.png").read_bytes(), b"public-img"
            )
            with self.assertRaises(ValueError):
                restore_media(archive, restored)
            self.assertTrue(archive.exists())

    def test_rejects_unsafe_archive_entry(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            archive = base / "unsafe.tar.gz"
            with tarfile.open(archive, "w:gz") as tar:
                payload = b"not allowed"
                info = tarfile.TarInfo("documents/../../secret.txt")
                info.size = len(payload)
                tar.addfile(info, BytesIO(payload))
            with self.assertRaises(ValueError):
                restore_media(archive, base / "out")
            self.assertFalse((base / "secret.txt").exists())

    def test_rejects_symlink_source_and_outside_backup(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            source = base / "uploads"
            (source / "documents").mkdir(parents=True)
            outside = base / "secret.txt"
            outside.write_text("private")
            (source / "documents" / "link.pdf").symlink_to(outside)
            with self.assertRaises(ValueError):
                backup_media(source, base / "snapshot.tar.gz")
            self.assertFalse((base / "snapshot.tar.gz").exists())
            with self.assertRaises(ValueError):
                backup_media(source, source / "inside.tar.gz")


if __name__ == "__main__":
    unittest.main()
