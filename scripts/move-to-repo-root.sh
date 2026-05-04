#!/usr/bin/env bash
# Move all app files from bookreader-platform/ to the Git repo root (parent folder),
# then remove the empty bookreader-platform directory. Run once.
#
# From repo root (ai-study-book):
#   bash bookreader-platform/scripts/move-to-repo-root.sh
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SUB="$(cd "${SCRIPT_DIR}/.." && pwd)"           # .../bookreader-platform
REPO="$(cd "${SUB}/.." && pwd)"                # .../ai-study-book (git root)

if [[ ! -d "${REPO}/.git" ]]; then
  echo "Error: parent of bookreader-platform is not a git repo: ${REPO}"
  exit 1
fi

if [[ -d "${SUB}/.git" ]]; then
  echo "Error: nested .git inside bookreader-platform — aborting."
  exit 1
fi

cd "${REPO}"
echo "Repo root: ${REPO}"
echo "Moving from: ${SUB}"
echo ""

MOVED=0
while IFS= read -r -d '' path; do
  name="$(basename "${path}")"
  if [[ -e "${REPO}/${name}" ]]; then
    echo "Error: target already exists — refusing to overwrite: ${REPO}/${name}"
    echo "Move or rename the existing path, then re-run."
    exit 1
  fi
  mv "${path}" "${REPO}/"
  ((++MOVED)) || true
done < <(find "${SUB}" -mindepth 1 -maxdepth 1 -print0)

if [[ -d "${SUB}" ]]; then
  leftover="$(find "${SUB}" -mindepth 1 | wc -l | tr -d ' ')"
  if [[ "${leftover}" != "0" ]]; then
    echo "Warning: ${SUB} not empty after move; listing:"
    ls -la "${SUB}"
    echo "Remove manually: rm -rf ${SUB}"
    exit 1
  fi
  rmdir "${SUB}"
fi

echo "Done. Moved ${MOVED} entries. Repo root now has client/, server/, etc."
echo "Next: git status && git add -A && git commit -m \"chore: move app from bookreader-platform to repo root\""
