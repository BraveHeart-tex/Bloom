#!/usr/bin/env bash
# The deploy artifact's hash (docs/deployment.md): SHA-256 over the sorted per-file SHA-256 list
# of the Worker bundle and static assets, from the repository root.
set -Eeuo pipefail
cd "$(dirname "$0")/.."
find apps/api/dist apps/web/dist -type f -print0 |
  LC_ALL=C sort -z |
  xargs -0 shasum -a 256 |
  shasum -a 256 |
  cut -d ' ' -f 1
