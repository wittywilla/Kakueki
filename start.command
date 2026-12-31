#!/bin/sh
# Double-click in Finder to start Kakueki on macOS.
sh "$(dirname -- "$0")/start.sh"
code=$?
# Keep the message readable if the window closes by itself.
if [ "$code" -ne 0 ] && [ "$code" -ne 130 ] && [ -t 0 ]; then
  printf '\nPress Return to close. '
  read -r _
fi
exit "$code"
