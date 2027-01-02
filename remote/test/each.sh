#!/bin/sh
# Runs every Rust test on its own, all at once, and stops any that hangs after a minute.
cd "$(dirname "$0")/.." || exit 1; out=$(mktemp -d)
cargo test --features meet --no-run > "$out/build" 2>&1 || { cat "$out/build"; rm -r "$out"; exit 1; }
t=$(sed -n 's/.*Executable tests\/strangers\.rs (\(.*\))$/\1/p' "$out/build"); names=$("$t" --list | sed -n 's/: test$//p')
if [ -z "$names" ]; then echo "FAIL  the stranger tests weren't found"; rm -r "$out"; exit 1; fi
cargo test --features meet --lib > "$out/unit" 2>&1 || touch "$out/failed"; grep "test result" "$out/unit" || cat "$out/unit"
for n in $names; do (if perl -e 'alarm 60; exec @ARGV' "$t" --exact "$n" --nocapture > "$out/$n" 2>&1; then echo "ok    $n"; else echo "FAIL  $n"; cat "$out/$n"; touch "$out/failed"; fi) & done; wait
if [ -e "$out/failed" ]; then rm -r "$out"; exit 1; fi; rm -r "$out"
