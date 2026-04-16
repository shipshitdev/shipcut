#!/bin/sh
set -eu

ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
PROJECT_NAME=${VERCEL_PROJECT_NAME:-shipcut.shipshit.dev}

cd "$ROOT_DIR"

bun run sync:docs
bun run --filter @shipcut/web build
vercel link --cwd apps/web/out --project "$PROJECT_NAME" --yes
vercel deploy --cwd apps/web/out --prod --yes
