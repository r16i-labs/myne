#!/usr/bin/env bash
#
# Sync Claude Cowork ("local agent mode") sessions out of ~/Library so the Myne
# browser dashboard can read them.
#
# Why this exists: Chrome's File System Access API hard-blocks ~/Library
# ("contains system files"), and it resolves symlinks to their real path — so a
# symlink into ~/Library is blocked too. The only way to view Cowork data in the
# browser is to mirror it to an ordinary folder (default: ~/cowork) and connect
# that copy in Myne. Re-run this whenever you want to pull in new sessions.
#
# Usage:
#   ./scripts/sync-cowork.sh            # mirror to ~/cowork
#   ./scripts/sync-cowork.sh ~/somewhere  # mirror to a custom destination
#
set -euo pipefail

DEST="${1:-$HOME/cowork}"
SUPPORT="$HOME/Library/Application Support"

# The app-support dir varies by build (Claude, Claude-LevelUpLabs, …). Pick the first
# one that actually contains a local-agent-mode-sessions folder.
SRC=""
for dir in "$SUPPORT"/Claude*/local-agent-mode-sessions; do
  if [ -d "$dir" ]; then
    SRC="$dir"
    break
  fi
done

if [ -z "$SRC" ]; then
  echo "error: no Cowork sessions found under:" >&2
  echo "  $SUPPORT/Claude*/local-agent-mode-sessions" >&2
  echo "Is Claude Cowork installed and has it been used at least once?" >&2
  exit 1
fi

mkdir -p "$DEST"
rsync -a --delete "$SRC/" "$DEST/"

echo "Synced Cowork sessions:"
echo "  from: $SRC"
echo "  to:   $DEST"
echo
echo "In Myne, open the Claude view and connect this folder via Cowork → Connect."
