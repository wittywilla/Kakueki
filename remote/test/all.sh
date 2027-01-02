cd remote || exit 9
cargo build --release --features meet 2>&1 | tail -3; export KAKUEKI_REMOTE=$CARGO_TARGET_DIR/release/kakueki-remote; [ -x "$KAKUEKI_REMOTE" ] || exit 8
sh test/each.sh > /tmp/kk-each.$$ 2>&1 & a=$!; node --test --test-reporter=spec test/*.test.mjs > /tmp/kk-e2e.$$ 2>&1 & b=$!
wait $a; x=$?; wait $b; y=$?; cat /tmp/kk-each.$$ /tmp/kk-e2e.$$; rm -f /tmp/kk-each.$$ /tmp/kk-e2e.$$; echo "RUST=$x E2E=$y"; [ $x = 0 ] && [ $y = 0 ]
