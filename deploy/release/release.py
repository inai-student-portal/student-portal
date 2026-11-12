#!/usr/bin/env python3
"""Guarded operator-side pinned-image deploy and schema-safe rollback.

No GitHub credentials, SSH execution, or student data manipulation.
Compose preserves named volumes. This tool NEVER downgrades Alembic.
"""
from __future__ import annotations

import argparse
from contextlib import contextmanager
import fcntl
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, build_opener, HTTPSHandler, HTTPRedirectHandler

REGISTRY = "ghcr.io/inai-student-portal/student-portal-"
IMAGE_RE = re.compile(r"^" + re.escape(REGISTRY) + r"(backend|frontend|backup)@sha256:[0-9a-f]{64}$")
TAG_RE = re.compile(r"^portal-v[0-9]+\.[0-9]+\.[0-9]+$")
SHA_RE = re.compile(r"^[0-9a-f]{40}$")
REVISION_RE = re.compile(r"^[a-zA-Z0-9_]{1,64}$")
SERVICES = ("migrate", "backend", "frontend", "backup")
ENV_KEYS = ("BACKEND_IMAGE", "FRONTEND_IMAGE", "BACKUP_IMAGE")


class ReleaseError(Exception):
    pass


def validate_manifest(data: object) -> dict:
    if not isinstance(data, dict):
        raise ReleaseError("Release manifest must be an object")
    if set(data) != {"release_tag", "source_commit", "alembic_head",
                     "backend_image", "frontend_image", "backup_image"}:
        raise ReleaseError("Release manifest has missing or unexpected fields")
    if not isinstance(data["release_tag"], str) or not TAG_RE.fullmatch(data["release_tag"]):
        raise ReleaseError("Release tag must have format portal-vX.Y.Z")
    if not isinstance(data["source_commit"], str) or not SHA_RE.fullmatch(data["source_commit"]):
        raise ReleaseError("Source commit must be a full Git SHA")
    if not isinstance(data["alembic_head"], str) or not REVISION_RE.fullmatch(data["alembic_head"]):
        raise ReleaseError("Invalid Alembic revision")
    for kind in ("backend", "frontend", "backup"):
        value = data[f"{kind}_image"]
        if not isinstance(value, str) or not IMAGE_RE.fullmatch(value) or (
            not value.startswith(REGISTRY + kind + "@")
        ):
            raise ReleaseError("Missing or unsafe immutable " + kind + " digest")
    return data


def load_manifest(path: Path) -> dict:
    try:
        return validate_manifest(json.loads(path.read_text(encoding="utf-8")))
    except (OSError, ValueError, UnicodeError) as exc:
        raise ReleaseError("Cannot read valid release manifest") from exc


def write_manifest(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    descriptor, tmp_name = tempfile.mkstemp(prefix=".release-", dir=path.parent)
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8") as handle:
            json.dump(data, handle, indent=2, sort_keys=True)
            handle.write("\n")
            handle.flush()
            os.fsync(handle.fileno())
        os.chmod(tmp_name, 0o600)
        os.replace(tmp_name, path)
    finally:
        if os.path.exists(tmp_name):
            os.unlink(tmp_name)


def image_environment(manifest: dict) -> dict:
    return {
        "BACKEND_IMAGE": manifest["backend_image"],
        "FRONTEND_IMAGE": manifest["frontend_image"],
        "BACKUP_IMAGE": manifest["backup_image"],
    }


def assert_fresh_backup(stamp: Path, max_age_hours: float = 27) -> None:
    try:
        age = time.time() - stamp.stat().st_mtime
    except OSError as exc:
        raise ReleaseError("No verified recent successful backup: deployment blocked") from exc
    if not 0 <= age <= max_age_hours * 3600:
        raise ReleaseError("Successful backup marker is stale: deployment blocked")


def ensure_compatible(current_revision: str, target: dict, *, rollback: bool) -> None:
    target_revision = target["alembic_head"]
    if rollback and current_revision != target_revision:
        raise ReleaseError("Rollback refused: live schema revision differs from previous image")
    # Forward releases may introduce additive Alembic changes; the operator
    # must check compatibility and recovery before any migration runs.


def run_checked(args: list[str], *, env: dict, capture: bool = False) -> str:
    try:
        result = subprocess.run(args, env=env, text=True, check=True,
                                capture_output=True, timeout=600)
        return result.stdout.strip() if capture else ""
    except (subprocess.CalledProcessError, OSError, subprocess.TimeoutExpired) as exc:
        # Never print Compose config, SQL credentials, webhook endpoints, output
        # or full command arguments (which could include sensitive env paths).
        raise ReleaseError("Deployment command failed; consult restricted operator logs") from exc


def compose_base(root: Path, envfile: Path) -> list[str]:
    return ["docker", "compose", "--env-file", str(envfile),
            "-f", str(root / "docker-compose.prod.yml"),
            "-f", str(root / "deploy/release/images.override.yml")]


def db_revision(root: Path, envfile: Path) -> str:
    # Read only; the existing db container is the authority on schema state.
    cmd = ["docker", "compose", "--env-file", str(envfile),
           "-f", str(root / "docker-compose.prod.yml"),
           "exec", "-T", "db", "sh", "-c",
           'psql -At -U "$POSTGRES_USER" -d "$POSTGRES_DB" '
           '-c "SELECT version_num FROM alembic_version"']
    output = run_checked(cmd, env=os.environ.copy(), capture=True)
    rows = [line.strip() for line in output.splitlines() if line.strip()]
    if len(rows) != 1 or not REVISION_RE.fullmatch(rows[0]):
        raise ReleaseError("Live schema must have exactly one valid Alembic head")
    return rows[0]


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def check_https(url: str) -> None:
    from urllib.parse import urlparse
    parsed = urlparse(url)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
        raise ReleaseError("Healthcheck must use a trusted HTTPS origin")
    if parsed.path not in ("", "/") or parsed.query or parsed.fragment:
        raise ReleaseError("Healthcheck URL must be an origin only")
    opener = build_opener(HTTPSHandler(), NoRedirect())
    for path in ("/", "/login", "/health", "/ready"):
        try:
            with opener.open(Request(url.rstrip("/") + path, method="GET"), timeout=8) as resp:
                if resp.status != 200:
                    raise ReleaseError("Post-release HTTPS healthcheck failed")
        except (HTTPError, URLError, TimeoutError, OSError) as exc:
            raise ReleaseError("Post-release HTTPS healthcheck failed") from exc


@contextmanager
def exclusive_lock(state_dir: Path):
    state_dir.mkdir(parents=True, exist_ok=True)
    with (state_dir / ".release.lock").open("a+b") as handle:
        try:
            fcntl.flock(handle.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as exc:
            raise ReleaseError("Another release operation is already active") from exc
        yield


def deploy(root: Path, envfile: Path, state: Path, target: dict,
           backup_stamp: Path, public_origin: str, *, rollback: bool,
           approve_schema_change: bool = False, recover: bool = False) -> None:
    with exclusive_lock(state):
        assert_fresh_backup(backup_stamp)
        old_path, previous_path = state / "current.json", state / "previous.json"
        live_revision = db_revision(root, envfile)
        ensure_compatible(live_revision, target, rollback=rollback or recover)
        if not rollback and not recover and live_revision != target["alembic_head"] and not approve_schema_change:
            raise ReleaseError("Schema change requires explicit --approve-schema-change and migration review")
        previous = load_manifest(old_path) if old_path.exists() else None
        if recover:
            if previous is None or previous != target:
                raise ReleaseError("Recovery must use the saved last successful release")
        elif rollback:
            if previous is None:
                raise ReleaseError("No previous successful release to roll back")
            if target == previous:
                raise ReleaseError("Target is already active")
        elif previous is not None and target == previous:
            raise ReleaseError("Already running this release")
        env = dict(os.environ)
        env.update(image_environment(target))
        compose = compose_base(root, envfile)

        # The override MUST remove all Docker builds. Reject any mutable
        # image/tag, exposed backend port, or unexpected build before pull.
        config = json.loads(run_checked(compose + ["--profile", "backup", "config", "--format", "json"],
                                        env=env, capture=True))
        for name in SERVICES:
            service = config["services"][name]
            if service.get("build") is not None:
                raise ReleaseError("Release Compose unexpectedly contains a build")
            expected = target[("backend" if name == "migrate" else name) + "_image"]
            if service.get("image") != expected:
                raise ReleaseError("Release Compose image does not match manifest")
            if service.get("ports"):
                raise ReleaseError("Private service exposed public ports")
        for kind in ("backend", "frontend", "backup"):
            run_checked(["docker", "pull", target[f"{kind}_image"]], env=env)

        if not rollback and not recover:
            # Operator explicitly approves schema migrations through this
            # guarded deploy. A DB+media backup must already have succeeded.
            run_checked(compose + ["run", "--rm", "migrate"], env=env)
            if db_revision(root, envfile) != target["alembic_head"]:
                raise ReleaseError("Post-migration database revision mismatch")
        else:
            # On rollback NEVER migrate/downgrade. The release is rejected
            # unless live DB revision exactly matches the previous manifest.
            if db_revision(root, envfile) != target["alembic_head"]:
                raise ReleaseError("Unsafe rollback revision mismatch")

        # Dependencies (notably migrate) are handled explicitly above.
        # On rollback --no-deps is CRITICAL: prevent Compose from rerunning
        # an older migration job through backend.depends_on.
        run_checked(compose + ["up", "-d", "--no-deps", "--no-build", "--pull", "never",
                               "--wait", "--wait-timeout", "240",
                               "backend", "frontend", "gateway"], env=env)
        check_https(public_origin)
        # Only record a successful transition after all healthchecks.
        # Recovering the last-known-good app after a failed deploy must NOT
        # overwrite current/previous release history.
        if not recover:
            if previous is not None:
                write_manifest(previous_path, previous)
            write_manifest(old_path, target)
        print("Release healthy:", target["release_tag"])


def main() -> int:
    parser = argparse.ArgumentParser(description="Pinned release deployment guard")
    parser.add_argument("command", choices=("inspect", "apply", "rollback", "recover"))
    parser.add_argument("--manifest", type=Path, help="Reviewed digest manifest for apply/inspect")
    parser.add_argument("--approve-schema-change", action="store_true",
                        help="Explicit approval after reviewing all forward migrations")
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[2])
    parser.add_argument("--state-dir", type=Path, default=Path("/var/lib/student-portal-release"))
    parser.add_argument("--backup-stamp", type=Path,
                        default=Path("/var/lib/student-portal/backup.last-success"))
    args = parser.parse_args()
    root = args.root.resolve()
    envfile = root / ".env.production"
    try:
        if args.approve_schema_change and args.command != "apply":
            raise ReleaseError("--approve-schema-change may only be used with apply")
        if args.command == "inspect":
            if args.manifest is None:
                raise ReleaseError("--manifest is required for inspect")
            manifest = load_manifest(args.manifest)
            print(json.dumps({"tag": manifest["release_tag"], "sha": manifest["source_commit"],
                              "alembic_head": manifest["alembic_head"]}, sort_keys=True))
            return 0
        if not envfile.is_file():
            raise ReleaseError("Missing operator-owned .env.production")
        if args.command == "apply":
            if args.manifest is None:
                raise ReleaseError("--manifest is required for apply")
            target = load_manifest(args.manifest)
        else:
            if args.manifest is not None:
                raise ReleaseError("Rollback/recovery always uses a saved verified manifest")
            target = load_manifest(args.state_dir / (
                "previous.json" if args.command == "rollback" else "current.json"
            ))
        # The validated domain comes from the operator's environment file,
        # not from user-supplied command line URLs or HTTP request headers.
        values = {}
        for line in envfile.read_text(encoding="utf-8").splitlines():
            if line.startswith("PORTAL_DOMAIN="):
                values["domain"] = line.partition("=")[2].strip()
        domain = values.get("domain", "")
        if not re.fullmatch(r"[A-Za-z0-9.-]{1,253}", domain):
            raise ReleaseError("Invalid portal domain")
        deploy(root, envfile, args.state_dir, target,
               args.backup_stamp, "https://" + domain,
               rollback=args.command == "rollback",
               approve_schema_change=args.approve_schema_change,
               recover=args.command == "recover")
        return 0
    except ReleaseError as exc:
        print("Release refused: " + str(exc), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
