#!/bin/sh
# Create every stream in STREAMS_DIR, or bring the existing ones up to date.

set -eu

# --- GLOBALS ---
# read by the nats cli
export NATS_URL="${NATS_URL:-nats://nats:4222}"
STREAMS_DIR="${STREAMS_DIR:-/streams}"

# --- CODE ---
for file in "$STREAMS_DIR"/*.json; do
  name="$(jq -r '.name' "$file")"

  # there already: its limits may have changed
  if nats stream info "$name" > /dev/null 2>&1; then
    nats stream edit "$name" --config "$file" --force > /dev/null
    echo "updated $name"
  else
    nats stream add "$name" --config "$file" > /dev/null
    echo "created $name"
  fi
done
