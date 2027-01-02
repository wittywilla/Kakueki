#!/bin/sh
# Builds the app's side for phones and says how big it is. It doesn't run it: that needs the real apps.
cd "$(dirname "$0")/.." || exit 1; ndk=$(ls -d "${ANDROID_HOME:-$HOME/Library/Android/sdk}"/ndk/* 2>/dev/null | tail -1)/toolchains/llvm/prebuilt/darwin-x86_64/bin
IPHONEOS_DEPLOYMENT_TARGET=15.0 cargo rustc --release --lib --no-default-features --target aarch64-apple-ios --crate-type cdylib 2>&1 | tail -3
CC_aarch64_linux_android=$ndk/aarch64-linux-android26-clang AR_aarch64_linux_android=$ndk/llvm-ar CARGO_TARGET_AARCH64_LINUX_ANDROID_LINKER=$ndk/aarch64-linux-android26-clang cargo rustc --release --lib --no-default-features --target aarch64-linux-android --crate-type cdylib 2>&1 | tail -3
for f in target/aarch64-apple-ios/release/libkakueki_remote.dylib target/aarch64-linux-android/release/libkakueki_remote.so; do [ -f "$f" ] && echo "$f: $(stat -f %z "$f") bytes, $(gzip -9c "$f" | wc -c | tr -d ' ') compressed"; done; xcrun vtool -show-build target/aarch64-apple-ios/release/libkakueki_remote.dylib | grep -E "platform|minos"
