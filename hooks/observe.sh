#!/bin/sh
# Fast POSIX wrapper that resolves Node.js on macOS/Linux even when launched
# from a GUI Electron process without interactive shell PATH initialization.
set -e

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"

if command -v node >/dev/null 2>&1; then
  exec node "$SCRIPT_DIR/observe.mjs"
fi

for CANDIDATE in \
  "/opt/homebrew/bin/node" \
  "/usr/local/bin/node" \
  "$HOME/.local/bin/node"
do
  if [ -x "$CANDIDATE" ]; then
    exec "$CANDIDATE" "$SCRIPT_DIR/observe.mjs"
  fi
done

# Check NVM latest installed version if present
if [ -d "$HOME/.nvm/versions/node" ]; then
  NVM_NODE="$(ls -1d "$HOME/.nvm/versions/node/"*/bin/node 2>/dev/null | tail -n 1)"
  if [ -n "$NVM_NODE" ] && [ -x "$NVM_NODE" ]; then
    exec "$NVM_NODE" "$SCRIPT_DIR/observe.mjs"
  fi
fi

# Non-zero exit fails open in Antigravity if Node.js cannot be located
exit 1
