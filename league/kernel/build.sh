#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
hotel="${HOTEL_ROOT:-$HOME/code/physical-ai-lab}"
[ "$(cat "$hotel/.product/revision")" = e8a9be2065cae1834dda3b7fc6ac4df0ba5d41bb ] || { echo "Unexpected Allocate revision"; exit 1; }
mkdir -p cache/kernel
sed "s|hotel/.product|$hotel/.product|" kernel/Cargo.template >cache/kernel/Cargo.toml
cp kernel/lib.rs cache/kernel/
cp kernel/Cargo.lock cache/kernel/
export RUSTC_WRAPPER="" CARGO_TARGET_DIR="$PWD/cache/target"
cargo test --manifest-path cache/kernel/Cargo.toml --locked
cargo build --manifest-path cache/kernel/Cargo.toml --locked --target wasm32-unknown-unknown --release
cp cache/target/wasm32-unknown-unknown/release/league_coach.wasm assets/coach.wasm
chmod 644 assets/coach.wasm
