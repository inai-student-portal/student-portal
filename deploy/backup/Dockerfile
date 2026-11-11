# Isolated one-shot backup/restore worker: pg_dump/pg_restore match PostgreSQL 17.
FROM postgres:17-alpine

RUN apk add --no-cache restic coreutils openssh-client \
    && mkdir -p /work /ci-restic-repo \
    && chown 999:999 /work /ci-restic-repo
COPY backup-entrypoint.sh /usr/local/bin/backup-entrypoint.sh
RUN chmod 0555 /usr/local/bin/backup-entrypoint.sh

# Backend's Debian system user is uid 999. Private 0600 documents must
# remain readable without elevating this worker to host root.
USER 999:999
ENV HOME=/work TMPDIR=/work RESTIC_CACHE_DIR=/work/cache
WORKDIR /work
ENTRYPOINT ["/usr/local/bin/backup-entrypoint.sh"]
CMD ["backup"]
