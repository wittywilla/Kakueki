#!/bin/sh
# Runs every Rust test on its own, all at once, and stops any that hangs after a minute.
cd "$(dirname "$0")/.." || exit 1; cargo test --features meet --no-run 2>&1 | grep -E "^(error|warning)" -A 8; t=$(ls -t target/debug/deps/strangers-* | grep -v '\.d$' | head -1); out=$(mktemp -d); cargo test --features meet --lib 2>&1 | grep "test result"
for n in $("$t" --list 2>/dev/null | sed -n 's/: test$//p'); do (if perl -e 'alarm 60; exec @ARGV' "$t" --exact "$n" --nocapture > "$out/$n" 2>&1; then echo "ok    $n"; else echo "FAIL  $n"; cat "$out/$n"; touch "$out/failed"; fi) & done; wait
if [ -e "$out/failed" ]; then rm -r "$out"; exit 1; fi; rm -r "$out"
