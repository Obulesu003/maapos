#!/usr/bin/env bash
# Capacitor build script
# Temporarily moves API routes and middleware out of the way for static export,
# since Next.js static export (output: 'export') is incompatible with API routes
# and middleware that use server-side features.

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

cd "$PROJECT_DIR"

# Temporary backup location
BACKUP_DIR="$PROJECT_DIR/.cap-build-tmp"

cleanup() {
  echo "Restoring API routes and middleware..."
  if [ -d "$BACKUP_DIR/api" ]; then
    mv "$BACKUP_DIR/api" app/api
  fi
  if [ -f "$BACKUP_DIR/middleware.ts" ]; then
    mv "$BACKUP_DIR/middleware.ts" middleware.ts
  fi
  rm -rf "$BACKUP_DIR"
  echo "Restore complete."
}

# Always restore on exit (success or failure)
trap cleanup EXIT

# Move API routes and middleware out of the way
mkdir -p "$BACKUP_DIR"
if [ -d "app/api" ]; then
  mv app/api "$BACKUP_DIR/api"
  echo "Moved app/api to backup."
fi
if [ -f "middleware.ts" ]; then
  mv middleware.ts "$BACKUP_DIR/middleware.ts"
  echo "Moved middleware.ts to backup."
fi

# Run static export build
echo "Building Next.js static export..."
CAPACITOR_BUILD=1 npx next build

echo "Static export complete. Syncing with Capacitor..."
npx cap sync

echo "Capacitor build complete!"
