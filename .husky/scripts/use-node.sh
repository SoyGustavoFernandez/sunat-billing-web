#!/usr/bin/env sh
# Hooks need the Node major of .nvmrc: borrow it from nvm for this process only, never switching the global one
required=$(cut -d. -f1 .nvmrc)
current=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)

if [ "$current" -lt "$required" ]; then
  if [ -n "${LOCALAPPDATA:-}" ] && command -v cygpath >/dev/null 2>&1; then
    for folder in "$(cygpath -u "$LOCALAPPDATA")/nvm/v$required".*; do
      if [ -x "$folder/node.exe" ]; then PATH="$folder:$PATH"; fi
    done
  fi
  for folder in "${NVM_DIR:-$HOME/.nvm}/versions/node/v$required".*; do
    if [ -x "$folder/bin/node" ]; then PATH="$folder/bin:$PATH"; fi
  done
  export PATH
fi
