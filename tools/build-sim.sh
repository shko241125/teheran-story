#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
cargo build --release --manifest-path sim/Cargo.toml --target wasm32-unknown-unknown --locked
cp sim/target/wasm32-unknown-unknown/release/teheran.wasm public/drive.wasm

