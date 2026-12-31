#!/bin/sh
# Starts Kakueki on Linux, and on macOS through start.command.
# Settings are environment variables, for example:  HOST=0.0.0.0 ./start.sh

# The real path matters: the server does not start from a symlinked one.
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P) && cd "$here" || exit 1

# Usual install places, in case this was started from a file manager.
PATH="$PATH:/usr/local/bin:/opt/homebrew/bin"
export PATH

help_install() {
  echo "Kakueki needs Node.js 22.13 or later. $1"
  echo
  if [ "$(uname -s)" = Darwin ]; then
    echo "Get the LTS installer from https://nodejs.org/en/download"
    echo "or, if you use Homebrew, run:  brew install node"
  else
    echo "Get the LTS version from https://nodejs.org/en/download"
    echo "The version in your system's package manager may be too old."
    echo "Or run Kakueki with Docker instead. See docs/INSTALL.md."
  fi
  echo
  echo "Then open a new terminal window and start Kakueki again."
  exit 1
}

command -v node >/dev/null 2>&1 || help_install "It was not found on this computer."
# 23.0 to 23.3 lack the built-in database that 22.13 has.
node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 23 || (a === 23 && b >= 4) || (a === 22 && b >= 13) ? 0 : 1)' ||
  help_install "This computer has $(node --version)."

echo "Starting Kakueki. Keep this window open. Press Control-C to stop."
exec node "$here/server/index.js"
