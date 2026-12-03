#!/bin/sh
# Renders the pictures made from docs/brand/ with headless Chrome. Run from the repository root.
#
#   icon.svg          -> custom_components/life_dashboard_wake/brand/ (icon and logo, 1x and 2x)
#   readme-icon.html  -> docs/readme-icon.png
#   family-card.html  -> docs/family/, the tiles of the "Part of Life Dashboard" section
#
# The logo is the icon, as in the other Life Dashboard integration: the mark has no wordmark.
set -e
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
BRAND=custom_components/life_dashboard_wake/brand
mkdir -p "$BRAND" docs/family
chrome() {
  "$CHROME" --headless=new --use-mock-keychain --password-store=basic --hide-scrollbars \
    --default-background-color=00000000 --virtual-time-budget=2000 "$@" 2>/dev/null
}

# Chrome lays a narrow window out wider than it is, so the 256 px icon is scaled down from the
# 512 px one with sips (part of macOS).
chrome --screenshot="$PWD/$BRAND/icon@2x.png" --window-size=512,512 --force-device-scale-factor=1 "file://$PWD/docs/brand/icon.svg"
sips -z 256 256 "$BRAND/icon@2x.png" --out "$BRAND/icon.png" >/dev/null
cp "$BRAND/icon.png" "$BRAND/logo.png"
cp "$BRAND/icon@2x.png" "$BRAND/logo@2x.png"

chrome --screenshot="$PWD/docs/readme-icon.png" --window-size=512,512 --force-device-scale-factor=1 "file://$PWD/docs/brand/readme-icon.html"

shot() { # shot <out> <width> <height> <query>
  chrome --screenshot="$PWD/docs/family/$1" --window-size="$2,$3" --force-device-scale-factor=2 \
    "file://$PWD/docs/brand/family-card.html?$4"
}
for theme in dark light; do
  for p in android ios; do shot "$p-$theme.png" 236 211 "p=$p&theme=$theme"; done
  for p in stack ha own-server; do shot "$p-$theme.png" 200 229 "p=$p&theme=$theme"; done
  for p in sleep-card screen-time-card year-card activity-card before-bed-card wake; do
    shot "$p-$theme.png" 186 190 "p=$p&theme=$theme"
  done
  shot "wake-here-$theme.png" 186 190 "p=wake&theme=$theme&here=1"
  shot "arrow-$theme.png" 24 36 "p=arrow&theme=$theme"
done
