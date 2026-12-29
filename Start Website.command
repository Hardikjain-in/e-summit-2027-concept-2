#!/bin/zsh
# Double-click to open the E SUMMIT 2027 site. Close this window to stop it.
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! command -v npm >/dev/null; then
  echo "Node.js is needed first. Install it from https://nodejs.org and try again."
  read -r "?Press Enter to close."
  exit 1
fi
[ -d node_modules ] || npm install || { read -r "?Install failed. Press Enter to close."; exit 1 }
npm run dev -- --open
