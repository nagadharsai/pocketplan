#!/bin/sh
# Installs PocketPlan into ~/pocketplan (or $BROKE_DIR) and starts it:
#   curl -fsSL https://raw.githubusercontent.com/nagadharsai/pocketplan/main/install.sh | sh
set -e
REPO="${BROKE_REPO:-https://github.com/nagadharsai/pocketplan.git}"
DIR="${BROKE_DIR:-$HOME/pocketplan}"

command -v git >/dev/null || { echo "PocketPlan needs git. Get it from https://git-scm.com/downloads, then run this again."; exit 1; }
command -v node >/dev/null || { echo "PocketPlan needs Node.js. Get the LTS version from https://nodejs.org, then run this again."; exit 1; }
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ] || { echo "PocketPlan needs Node.js 20 or newer. Get it from https://nodejs.org, then run this again."; exit 1; }

if [ -d "$DIR/.git" ]; then echo "PocketPlan is already in $DIR. Starting it."; else git clone --quiet "$REPO" "$DIR"; fi
cd "$DIR"

# Adds a `pocketplan` command, so a new Terminal window starts it again with one word.
LINE="alias pocketplan='node \"$DIR/scripts/start.mjs\"'"
for RC in "$HOME/.zshrc" "$HOME/.bashrc" "$HOME/.bash_profile"; do
  [ "$RC" = "$HOME/.zshrc" ] || [ -f "$RC" ] || continue # zsh is the Mac default; bash files only if they exist
  grep -qxF "$LINE" "$RC" 2>/dev/null || printf '\n# PocketPlan\n%s\n' "$LINE" >> "$RC"
done
BROKE_TIP=1 exec node scripts/start.mjs
