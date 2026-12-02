#!/usr/bin/env bash
# Deploy the static dist/ build to Cloudflare Pages.
# Usage: ./deploy.sh            (first run creates the project interactively)
#        ./deploy.sh my-project (uses/creates that project name)
set -euo pipefail
cd "$(dirname "$0")"

PROJECT="${1:-solstice-field-almanac}"

pnpm install
pnpm build

if ! command -v wrangler >/dev/null 2>&1; then
  echo "wrangler is not installed; installing dev dependency…" >&2
  pnpm add -D wrangler
fi

# Static asset upload — no functions, no server.
pnpm exec wrangler pages deploy ./dist --project-name="$PROJECT"
