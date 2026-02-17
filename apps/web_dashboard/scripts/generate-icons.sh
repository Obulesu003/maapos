#!/usr/bin/env bash
# generate-icons.sh
# Generates app icons and splash screens for Android and iOS using @capacitor/assets.
#
# Prerequisites:
#   npm install -g @capacitor/assets
#
# Usage:
#   1. Place your source icon at assets/icon.png (1024x1024, no transparency for iOS)
#   2. Place your source splash at assets/splash.png (2732x2732, centered logo)
#   3. Optionally place assets/icon-foreground.png and assets/icon-background.png
#      for Android adaptive icons
#   4. Run this script: bash scripts/generate-icons.sh
#
# Keystore generation (for Android release signing):
#   keytool -genkey -v -keystore maa-pos-release.keystore \
#     -alias maa-pos -keyalg RSA -keysize 2048 -validity 10000 \
#     -storepass <your-store-password> -keypass <your-key-password> \
#     -dname "CN=Maa POS, OU=Mobile, O=MaaPOS, L=City, ST=State, C=IN"
#
#   IMPORTANT: Store the keystore file securely. If lost, you cannot update
#   the app on Google Play Store.

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

cd "$PROJECT_DIR"

# Check if @capacitor/assets is available
if ! npx @capacitor/assets --help >/dev/null 2>&1; then
  echo "Error: @capacitor/assets not found."
  echo "Install it: npm install -g @capacitor/assets"
  exit 1
fi

# Check for source assets
if [ ! -f "assets/icon.png" ]; then
  echo "Error: assets/icon.png not found."
  echo "Place a 1024x1024 PNG icon at assets/icon.png"
  exit 1
fi

echo "Generating app icons and splash screens..."

npx @capacitor/assets generate \
  --iconBackgroundColor '#ffffff' \
  --iconBackgroundColorDark '#1a1a1a' \
  --splashBackgroundColor '#ffffff' \
  --splashBackgroundColorDark '#1a1a1a'

echo "Icon and splash screen generation complete!"
echo "Run 'npx cap sync' to copy assets to native projects."
