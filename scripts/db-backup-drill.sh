#!/usr/bin/env bash
set -euo pipefail

# Automated PostgreSQL backup & restore drill helper.
# Never prints DATABASE_URL or credentials.
#
# Usage:
#   DATABASE_URL="postgres://..." ./scripts/db-backup-drill.sh backup [out_dir]
#   RESTORE_TEST_URL="postgres://..." ./scripts/db-backup-drill.sh restore-verify <backup.sql.gz>
#
# Safety:
#   restore-verify refuses to run against any host containing "prisma.io" or "prod"
#   so a drill can never overwrite production data.

MODE="${1:-}"
TARGET="${2:-}"

if [[ -z "${MODE}" ]]; then
  echo "Usage: $0 <backup|restore-verify> [path]" >&2
  exit 2
fi

case "${MODE}" in
  backup)
    if [[ -z "${DATABASE_URL:-}" ]]; then
      echo "ERROR: DATABASE_URL is not set." >&2
      exit 1
    fi
    OUT_DIR="${TARGET:-./backups}"
    mkdir -p "${OUT_DIR}"
    STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
    OUT_FILE="${OUT_DIR}/aplus-backup-${STAMP}.sql.gz"
    echo "[backup] Dumping database to ${OUT_FILE}..."
    pg_dump --no-owner --no-privileges --format=plain "${DATABASE_URL}" | gzip -9 > "${OUT_FILE}"
    sha256sum "${OUT_FILE}" > "${OUT_FILE}.sha256"
    echo "[backup] Complete. Checksum saved to ${OUT_FILE}.sha256"
    ls -lh "${OUT_FILE}"
    ;;

  restore-verify)
    if [[ -z "${TARGET}" || ! -f "${TARGET}" ]]; then
      echo "ERROR: Provide an existing .sql.gz backup file path." >&2
      exit 1
    fi
    if [[ -z "${RESTORE_TEST_URL:-}" ]]; then
      echo "ERROR: RESTORE_TEST_URL (local/staging DB) is not set." >&2
      exit 1
    fi
    if [[ "${RESTORE_TEST_URL}" == *"prisma.io"* || "${RESTORE_TEST_URL}" == *"prod"* ]]; then
      echo "ABORT: Refusing to run restore drill against a production-like host." >&2
      exit 1
    fi
    if [[ -f "${TARGET}.sha256" ]]; then
      echo "[restore-verify] Verifying SHA-256 checksum..."
      sha256sum -c "${TARGET}.sha256"
    fi
    echo "[restore-verify] Restoring into test database..."
    gunzip -c "${TARGET}" \
      | sed -E '/^(CREATE|COMMENT ON) EXTENSION (IF NOT EXISTS )?"?prisma_postgres"?/d' \
      | psql --set ON_ERROR_STOP=on "${RESTORE_TEST_URL}" > /dev/null
    echo "[restore-verify] Checking core table counts..."
    psql --set ON_ERROR_STOP=on "${RESTORE_TEST_URL}" -c "
      SELECT 'users' AS table_name, COUNT(*) FROM \"User\"
      UNION ALL SELECT 'courses', COUNT(*) FROM \"Course\"
      UNION ALL SELECT 'enrollments', COUNT(*) FROM \"Enrollment\"
      UNION ALL SELECT 'assessments', COUNT(*) FROM \"Assessment\";
    "
    echo "[restore-verify] Restore drill passed."
    ;;

  *)
    echo "ERROR: Unknown mode '${MODE}'. Use 'backup' or 'restore-verify'." >&2
    exit 2
    ;;
esac
