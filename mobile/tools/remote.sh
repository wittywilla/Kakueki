#!/bin/sh
# Builds the connection to a server from away into the phone apps. Ordinary builds don't have it: run this first, then build the app as usual. Removing mobile/build/remote takes it out again.
#   mobile/tools/remote.sh ios|android
# iPhone and iPad need a Mac with Xcode. Android needs the NDK. Both need Rust, with the targets named below.
set -eu
here=$(cd "$(dirname "$0")/.." && pwd); out="$here/build/remote"; cd "$here/../remote"; target="${CARGO_TARGET_DIR:-$PWD/target}"
# No folder names from this computer in the app.
export RUSTFLAGS="--remap-path-prefix=$HOME=. ${RUSTFLAGS:-}"
build() { cargo rustc --release --lib --no-default-features --target "$1" --crate-type "$2"; }
case ${1:-} in
ios)
  export IPHONEOS_DEPLOYMENT_TARGET=15.0
  for t in aarch64-apple-ios aarch64-apple-ios-sim; do build $t staticlib; mkdir -p "$out/$t"; cp "$target/$t/release/libkakueki_remote.a" "$out/$t/"; done
  cat > "$out/ios.xcconfig" <<X
SWIFT_ACTIVE_COMPILATION_CONDITIONS = \$(inherited) REMOTE
SWIFT_INCLUDE_PATHS = "\$(SRCROOT)/../../remote/apple"
LIBRARY_SEARCH_PATHS[sdk=iphoneos*] = "\$(SRCROOT)/../build/remote/aarch64-apple-ios"
LIBRARY_SEARCH_PATHS[sdk=iphonesimulator*] = "\$(SRCROOT)/../build/remote/aarch64-apple-ios-sim"
EXCLUDED_ARCHS[sdk=iphonesimulator*] = x86_64
OTHER_LDFLAGS = \$(inherited) -lkakueki_remote -framework Security -framework SystemConfiguration -framework Network
X
  ;;
android)
  ndk=$(ls -d "${ANDROID_HOME:-$HOME/Library/Android/sdk}"/ndk/*/toolchains/llvm/prebuilt/*/bin | tail -1)
  for a in "arm64-v8a aarch64-linux-android aarch64-linux-android" "x86_64 x86_64-linux-android x86_64-linux-android" "armeabi-v7a armv7-linux-androideabi armv7a-linux-androideabi"; do
    set -- $a; t=$(echo "$2" | tr - _); T=$(echo "$t" | tr a-z A-Z)
    # An app with this for only some kinds of phone can't be installed on the others, so a real release needs all three.
    rustup target list --installed | grep -qx "$2" || { echo "warning: $2 isn't installed (rustup target add $2), so this build is only for testing" >&2; continue; }
    export "CC_$t=$ndk/${3}26-clang" "AR_$t=$ndk/llvm-ar" "CARGO_TARGET_${T}_LINKER=$ndk/${3}26-clang" "CARGO_TARGET_${T}_RUSTFLAGS=$RUSTFLAGS -C link-arg=-Wl,-z,max-page-size=16384"
    (unset RUSTFLAGS; build "$2" cdylib); mkdir -p "$out/jniLibs/$1"; cp "$target/$2/release/libkakueki_remote.so" "$out/jniLibs/$1/"
  done ;;
*) echo "say ios or android" >&2; exit 2;;
esac
find "$out" -type f -exec ls -l {} +
