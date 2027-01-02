#!/bin/sh
# Copies the whole course into the full app, as a folder called inside. Xcode runs this each time it builds Kakueki.
set -e
from="$SRCROOT/../build/inside" to="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/inside"
for file in index.html files.json; do
  [ -f "$from/$file" ] || { echo "error: The course isn't packed yet, so there's nothing to put inside Kakueki. Run \"node mobile/tools/pack.mjs\" first (add --no-voice for a small, quick one), then build again. Kakueki Lite doesn't need it."; exit 1; }
done
rm -rf "$to"
cp -Rc "$from" "$to" 2>/dev/null || { rm -rf "$to"; cp -R "$from" "$to"; } # -c costs no space, but only works within one disk
