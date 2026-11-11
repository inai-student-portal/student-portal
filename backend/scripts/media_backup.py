"""Backup and verify media without trusting archive entry paths.

This is an operator-run snapshot, not automatic production scheduling.
Do not copy archives with private documents into git or public web directories.
"""
import argparse
import hashlib
from io import BytesIO
import json
import os
from pathlib import Path
import re
import tarfile

CATEGORIES = {"news", "events", "clubs", "teachers", "programs", "partners", "pages", "documents"}
MANIFEST_NAME = "__manifest__.json"
MAX_RESTORE_FILE = 50 * 1024 * 1024


def _valid_name(name: str) -> bool:
    parts = Path(name).parts
    return (
        len(parts) == 2
        and parts[0] in CATEGORIES
        and bool(re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.-]{0,200}", parts[1]))
        and ".." not in parts[1]
        and "\\" not in name
    )


def backup_media(root: Path, archive: Path) -> int:
    """Take a verified, non-destructive snapshot of existing regular media files."""
    root = root.expanduser().resolve(strict=True)
    archive = archive.expanduser().absolute()
    if archive.is_relative_to(root) or archive.exists():
        raise ValueError("Backup must be a new file outside the media directory")
    archive.parent.mkdir(parents=True, exist_ok=True)
    fd = os.open(archive, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    manifest = {}
    try:
        with os.fdopen(fd, "wb") as output, tarfile.open(fileobj=output, mode="w:gz") as tar:
            for category in sorted(CATEGORIES):
                folder = root / category
                if not folder.exists():
                    continue
                if folder.is_symlink() or not folder.is_dir():
                    raise ValueError("Media category must be a regular directory")
                for entry in sorted(folder.iterdir()):
                    if entry.is_symlink() or not entry.is_file():
                        raise ValueError("Refusing to back up symlinks or non-regular media")
                    name = f"{category}/{entry.name}"
                    if not _valid_name(name):
                        raise ValueError("Unsafe media filename")
                    data = entry.read_bytes()
                    manifest[name] = hashlib.sha256(data).hexdigest()
                    item = tarfile.TarInfo(name)
                    item.size = len(data)
                    item.mode = 0o600 if category == "documents" else 0o644
                    tar.addfile(item, BytesIO(data))
            data = json.dumps(manifest, sort_keys=True).encode("utf-8")
            item = tarfile.TarInfo(MANIFEST_NAME)
            item.size = len(data)
            item.mode = 0o600
            tar.addfile(item, BytesIO(data))
        _verify_archive(archive)
        return len(manifest)
    except Exception:
        archive.unlink(missing_ok=True)
        raise


def _verify_archive(archive: Path) -> dict[str, bytes]:
    with tarfile.open(archive, "r:gz") as tar:
        files = {}
        manifest = None
        for item in tar:
            if not item.isfile():
                raise ValueError("Archive contains unexpected file type")
            if item.name == MANIFEST_NAME:
                if manifest is not None or item.size > 2 * 1024 * 1024:
                    raise ValueError("Invalid backup manifest")
                manifest = json.load(tar.extractfile(item))
                continue
            if not _valid_name(item.name) or item.name in files or item.size > MAX_RESTORE_FILE:
                raise ValueError("Invalid media entry in backup")
            files[item.name] = tar.extractfile(item).read()
        if not isinstance(manifest, dict) or set(manifest) != set(files):
            raise ValueError("Incomplete media archive")
        for name, data in files.items():
            if hashlib.sha256(data).hexdigest() != manifest[name]:
                raise ValueError("Media backup checksum mismatch")
        return files


def restore_media(archive: Path, destination: Path) -> int:
    """Restore into a NEW empty directory only. Never overwrite existing data."""
    files = _verify_archive(archive.expanduser().resolve(strict=True))
    destination = destination.expanduser().absolute()
    if destination.exists() and any(destination.iterdir()):
        raise ValueError("Refusing to overwrite an existing media directory")
    destination.mkdir(parents=True, exist_ok=True, mode=0o700)
    for name, data in files.items():
        category, filename = name.split("/", 1)
        folder = destination / category
        folder.mkdir(mode=0o700, exist_ok=True)
        if folder.is_symlink():
            raise ValueError("Unsafe destination")
        target = folder / filename
        flags = os.O_CREAT | os.O_EXCL | os.O_WRONLY
        if hasattr(os, "O_NOFOLLOW"):
            flags |= os.O_NOFOLLOW
        fd = os.open(target, flags, 0o600 if category == "documents" else 0o644)
        with os.fdopen(fd, "wb") as stream:
            stream.write(data)
    return len(files)


def main():
    parser = argparse.ArgumentParser(description="Media snapshot and restore verification")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--backup-from", type=Path)
    mode.add_argument("--verify", type=Path)
    mode.add_argument("--restore-from", type=Path)
    parser.add_argument("--archive", type=Path)
    parser.add_argument("--destination", type=Path)
    args = parser.parse_args()
    if args.backup_from:
        if args.archive is None:
            parser.error("--archive required for backup")
        count = backup_media(args.backup_from, args.archive)
    elif args.verify:
        count = len(_verify_archive(args.verify))
    else:
        if args.destination is None:
            parser.error("--destination required for restore")
        count = restore_media(args.restore_from, args.destination)
    print(f"Verified media files: {count}")


if __name__ == "__main__":
    main()
