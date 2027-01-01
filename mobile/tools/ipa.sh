#!/bin/sh
# Makes Kakueki and Kakueki Lite for AltStore: two .ipa files and the list AltStore reads, all in mobile/build/altstore/. Needs a Mac with Xcode, and the course packed first.
#   node mobile/tools/pack.mjs && mobile/tools/ipa.sh [<release tag>]
# Nothing is signed. AltStore signs each copy with the Apple ID of the person who installs it, so no certificate, team or Apple account is used here.
set -eu
here=$(cd "$(dirname "$0")/.." && pwd) && cd "$here"
version=$(node -p "require('../package.json').version") out="$here/build/altstore" work="$here/build/ipa"
stop() { echo "error: $*" >&2; exit 1; }
rm -rf "$out" "$work"; mkdir -p "$out" "$work"

make() { # make <scheme> <file name>
  app="$work/$1.xcarchive/Products/Applications/$1.app" ipa="$out/$2-$version-ios.ipa"
  # The prefix map keeps this computer's folder names out of the app.
  xcodebuild archive -project ios/Kakueki.xcodeproj -scheme "$1" -configuration Release -destination 'generic/platform=iOS' -archivePath "$work/$1.xcarchive" -derivedDataPath "$work/dd" \
    CODE_SIGNING_ALLOWED=NO 'OTHER_SWIFT_FLAGS=$(inherited) -file-prefix-map $(SRCROOT)=ios' -quiet
  read_plist() { plutil -extract "$1" raw -o - "$app/Info.plist"; }
  [ "$(lipo -archs "$app/$1")" = arm64 ] || stop "$1 isn't built for arm64 alone."
  [ "$(read_plist MinimumOSVersion)" = 15.0 ] || stop "$1 no longer runs on iOS 15.0. If that's meant, change it here and in the guide."
  case $version in "$(read_plist CFBundleShortVersionString)"*) ;; *) stop "$1 has another version than package.json ($version).";; esac
  # A free Apple ID can't sign for most entitlements, and every extension uses up one of its 10 app ids. Neither app has any.
  left=$(find "$app" \( -name _CodeSignature -o -name '*.mobileprovision' -o -name '*.xcent' -o -name '*.appex' -o -name '*.dSYM' -o -name .DS_Store \) | head -5); [ -z "$left" ] || stop "$1 has something that shouldn't be in it: $left"
  ! codesign -d "$app/$1" 2>/dev/null || stop "$1 is already signed."
  ! grep -rlF "$HOME/" "$app" || stop "$1 names a folder on this computer."
  rm -rf "$work/Payload"; mkdir "$work/Payload"; mv "$app" "$work/Payload/"
  (cd "$work" && zip -qryX -n .bin "$ipa" Payload) # the voice is already as small as it gets
  unzip -tqq "$ipa"
}

make Kakueki Kakueki
voice=$(node -p "require('$work/Payload/Kakueki.app/inside/files.json').voice")
# A quick build without the voice is only for trying this script, so its name says so.
[ "$voice" = true ] || mv "$out/Kakueki-$version-ios.ipa" "$out/Kakueki-$version-no-voice-ios.ipa"
make KakuekiLite Kakueki-Lite
[ ! -e "$work/Payload/KakuekiLite.app/inside" ] || stop "Kakueki Lite has the course inside it."

cp ios/Kakueki/Assets.xcassets/AppIcon.appiconset/icon.png "$out/icon.png"; cp ios/Kakueki/Assets.xcassets/AppIconLite.appiconset/icon.png "$out/icon-lite.png"
node tools/altstore.mjs "$out" "${1:-v$version}"
rm -rf "$work"
ls -l "$out"
