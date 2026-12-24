#!/usr/bin/env bash
# MTOE installer. Run by YOU, never by an agent: MTOE itself never installs anything at runtime.
#
#   scripts/install.sh [--skill] [--plugin] [--subskills] [--companion spannercg]
#                      [--enable-spannercg] [--all] [--dry-run] [--help]
#
# With no flags it installs the skill and the OpenCode plugin.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SKILLS_DIR="${SKILLS_DIR:-$HOME/.config/opencode/skills}"
case "$(uname -s)" in
  Darwin) PLUGIN_DIR_DEFAULT="$HOME/Library/Application Support/rune-opencode/plugins/mtoe" ;;
  *)      PLUGIN_DIR_DEFAULT="" ;;
esac
PLUGIN_DIR="${PLUGIN_DIR:-$PLUGIN_DIR_DEFAULT}"
USER_CONFIG="$HOME/.mtoe/config.md"

DO_SKILL=0; DO_PLUGIN=0; DO_SUB=0; DO_SPANNER=0; DO_ENABLE=0; DRY=0
[ $# -eq 0 ] && { DO_SKILL=1; DO_PLUGIN=1; }
while [ $# -gt 0 ]; do
  case "$1" in
    --skill) DO_SKILL=1 ;;
    --plugin) DO_PLUGIN=1 ;;
    --subskills) DO_SUB=1 ;;
    --companion)
      shift; [ "${1:-}" = "spannercg" ] || { echo "Unknown companion: ${1:-}. Supported: spannercg" >&2; exit 2; }
      DO_SPANNER=1 ;;
    --enable-spannercg) DO_ENABLE=1 ;;
    --all) DO_SKILL=1; DO_PLUGIN=1; DO_SUB=1; DO_SPANNER=1; DO_ENABLE=1 ;;
    --dry-run) DRY=1 ;;
    -h|--help) sed -n '2,9p' "$0"; exit 0 ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
  shift
done

run() { if [ "$DRY" = 1 ]; then echo "[dry-run] $*"; else "$@"; fi; }

if [ "$DO_SKILL" = 1 ]; then
  echo "==> Installing skill 'mtoe' (with experts/) to $SKILLS_DIR/mtoe"
  run mkdir -p "$SKILLS_DIR"
  run rm -rf "$SKILLS_DIR/mtoe"
  run cp -R "$ROOT/skills/mtoe" "$SKILLS_DIR/mtoe"
fi

if [ "$DO_SUB" = 1 ]; then
  for s in mtoe-explore mtoe-factory mtoe-review; do
    echo "==> Installing sub-skill '$s' to $SKILLS_DIR/$s"
    run mkdir -p "$SKILLS_DIR"
    run rm -rf "$SKILLS_DIR/$s"
    run cp -R "$ROOT/skills/$s" "$SKILLS_DIR/$s"
  done
fi

if [ "$DO_PLUGIN" = 1 ]; then
  if [ -z "$PLUGIN_DIR" ]; then
    echo "!! Unknown OpenCode plugin folder for this OS. Re-run with PLUGIN_DIR=/path/to/plugins/mtoe" >&2
    exit 1
  fi
  echo "==> Installing OpenCode plugin to $PLUGIN_DIR"
  run mkdir -p "$PLUGIN_DIR"
  run rm -rf "$PLUGIN_DIR"
  run cp -R "$ROOT/plugins/opencode" "$PLUGIN_DIR"
fi

if [ "$DO_SPANNER" = 1 ]; then
  echo "==> Companion: spannercg (https://github.com/cloudspannerecosystem/spannercg)"
  command -v node >/dev/null 2>&1 || { echo "!! Node.js 22.16+ is required." >&2; exit 1; }
  if ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=16)?0:1)'; then
    echo "!! Node.js $(node --version) is too old; spannercg needs 22.16+." >&2; exit 1
  fi
  run npm i -g @google-cloud/spannercg
  echo "    Registering the MCP server with your detected agents (follow the prompts):"
  run spannercg install
  cat <<'EOF'
    Next steps (not automated, they need your Google Cloud details):
      gcloud auth application-default login
      spannercg connect            # team instance, or: spannercg setup --backend omni
      spannercg repos              # verify
    Then restart OpenCode so it loads the spannercg_explore tool.
EOF
fi

if [ "$DO_ENABLE" = 1 ]; then
  echo "==> Enabling spannercg for all your projects in $USER_CONFIG"
  run mkdir -p "$(dirname "$USER_CONFIG")"
  if [ "$DRY" = 1 ]; then
    echo "[dry-run] set 'spannercg: enabled' in $USER_CONFIG"
  elif [ -f "$USER_CONFIG" ] && grep -q '^spannercg:' "$USER_CONFIG"; then
    sed -i.bak 's/^spannercg:.*/spannercg: enabled/' "$USER_CONFIG" && rm -f "$USER_CONFIG.bak"
  else
    echo "spannercg: enabled" >> "$USER_CONFIG"
  fi
fi

echo "Done. Restart OpenCode to load the skill and plugin."
