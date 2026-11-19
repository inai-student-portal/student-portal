# SP-012 — Media security, durability and recovery

**Requirements:** FR-10, NFR-05/08, AC-09, AC-10, AC-13, AC-14. This is a technical implementation, not a production recovery certification.

## Public vs private access

- Image categories: news, events, clubs, teachers, programs, partners, pages. Existing `/uploads/<category>/<filename>` URLs are public only while a publicly visible record references the image. Draft and unattached images require an authenticated editor permitted to work with the category. An unauthorized request returns 404.
- **Documents are never mounted as static files.** A request for `/uploads/documents/<filename>` queries the database first. Published **and** active documents may be downloaded publicly. Draft/inactive documents require a valid administrator session; an unauthorised attempt returns 404 and no bytes.
- Files not referenced by a document database row are not downloadable from the documents route. Draft file references must not be embedded in public content. Document downloads are served as attachments with `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`.
- Administrative deletion is limited to expected media categories and refuses document files still referenced in the database.
- Uploaded filenames are randomly generated and kept inside the configured `UPLOAD_DIR`.

## File formats and limits

- Images: JPEG, PNG, GIF, WebP; Pillow verifies file structures and decodes pixels. Maximum 5 MiB for ordinary images, 10 MiB for teacher/partner/page images; limit 35 million pixels.
- Documents: PDF (header and EOF marker), UTF-8 TXT, OOXML DOCX/XLSX/PPTX (ZIP integrity and expected internal entries), ZIP with bounds on entry count and expanded size. Maximum 50 MiB compressed/uploaded. PDF signature validation **does not equal full malware or parser vulnerability scanning**.
- Legacy DOC/XLS/PPT/RAR uploads are intentionally rejected until there is an approved, sandboxed validator. Previously uploaded files remain untouched.
- A client-supplied MIME type must match the verified type or be `application/octet-stream`. The server returns a derived content type.
- Neither uploaded files nor compressed archive contents are executed or extracted by the HTTP application.

## Media storage with PostgreSQL Compose

The optional `docker-compose.postgres.yml` overlay now mounts a persistent named Docker volume `media_data` on `/app/uploads`. The backend sets `UPLOAD_DIR=/app/uploads`. Data in this volume is not removed by a normal `docker compose down`.

**Important:** Mounting a new volume over `/app/uploads` may hide uploads from the legacy bind-mounted host folder `./backend/uploads`. It **does not** delete those host files. For a real existing installation, inventory and copy those files into the media volume under an approved maintenance window *before* switching traffic. Preserve the original host folder and backups; do not run `docker compose down -v`.

The standalone development Compose continues to use legacy `./backend/uploads`; the overlay is opt-in, not a deploy-ready production stack.

## Backup, verify and restore (operator workflow)

From `backend/` on an authorised machine, keep archives **outside the uploads tree**, private and away from GitHub:

```bash
python scripts/media_backup.py --backup-from /path/to/uploads --archive /private/backups/media.tar.gz
python scripts/media_backup.py --verify /private/backups/media.tar.gz
python scripts/media_backup.py --restore-from /private/backups/media.tar.gz --destination /private/empty-restore
```

The snapshot archives only regular files in known media categories and records SHA-256 hashes in its manifest. The verifier rejects missing files, forged hashes, symlinks and unsafe file names; restore refuses a non-empty target and never uses automatic tar extraction.

**This is a backup/restore utility, not a scheduled or encrypted backup service.** Establish encrypted offsite media backups and PostgreSQL backups together. Test restores periodically on staging, monitor failures and record recovery times (proposed RPO 24h, RTO 4h subject to customer approval). Restore DB and media from compatible points in time to preserve document references.

## CI evidence and remaining work

The SP-012 test suite checks fake/mismatched images, damaged files, archive exhaustion/traversal, private drafts, public published downloads, uploads by nonadmins, deletion path isolation, and media backup/restore. It does not prove real host-volume durability, virus scanning or production failover; staging smoke tests are still required for AC-13/14. Record the CI run and staging restore log before closing SP-012.
