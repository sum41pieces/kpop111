#!/usr/bin/env bash
# Aggregate test entrypoint (non-destructive)
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT_DIR"

echo "[tests] running image mark/remove dry-run"
if [ -f "scripts/tests/test_image_mark_remove.sh" ]; then
  bash scripts/tests/test_image_mark_remove.sh
else
  echo "skip: scripts/tests/test_image_mark_remove.sh not found"
fi

echo "[tests] running fix_image_references dry-run"
if [ -f "scripts/tests/test_fix_image_references_dryrun.sh" ]; then
  bash scripts/tests/test_fix_image_references_dryrun.sh
else
  echo "skip: scripts/tests/test_fix_image_references_dryrun.sh not found"
fi

echo "[tests] done"

