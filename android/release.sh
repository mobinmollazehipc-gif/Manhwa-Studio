#!/usr/bin/env bash
# Publishes the Android build of the current version:
#   bash android/release.sh            # build if dist/ is outdated, then upload
#   bash android/release.sh --no-build # upload what is already in dist/
#
# It uploads two files to the GitHub release tagged v<version>, creating the
# release from the matching CHANGELOG.md section when it does not exist yet:
#   MobinStudio-<version>.apk
#   MobinStudio-<version>.apk.sha256   (written by android/build.sh)
#
# Needs an authenticated GitHub CLI: `gh auth login`, or GH_TOKEN in the
# environment. The APK must be signed (the app refuses unsigned builds).
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(cd .. && pwd)"
VER="$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([0-9.]*\)".*/\1/p' "$ROOT/app/package.json" | head -1)"
[ -n "$VER" ] || { echo "no version in app/package.json" >&2; exit 1; }
TAG="v$VER"
APK="$ROOT/dist/MobinStudio-$VER.apk"
SUM="$APK.sha256"

BUILD=1
[ "${1:-}" = "--no-build" ] && BUILD=0

if [ "$BUILD" = 1 ]; then
  bash ./build.sh
fi
[ -s "$APK" ] || { echo "missing $APK (run without --no-build to build it)" >&2; exit 1; }

# build.sh writes the hash next to the APK; redo it if the APK was rebuilt
# elsewhere (the app checks this exact file before installing).
if command -v sha256sum >/dev/null 2>&1; then
  ( cd "$ROOT/dist" && sha256sum "MobinStudio-$VER.apk" > "MobinStudio-$VER.apk.sha256" )
else
  ( cd "$ROOT/dist" && shasum -a 256 "MobinStudio-$VER.apk" > "MobinStudio-$VER.apk.sha256" )
fi
cat "$SUM"

# gh may live outside PATH (e.g. a user-local install in ~/bin)
GH="$(command -v gh 2>/dev/null || true)"
if [ -z "$GH" ] && [ -x "$HOME/bin/gh" ]; then GH="$HOME/bin/gh"; fi
[ -n "$GH" ] || {
  echo "GitHub CLI (gh) not found in PATH or \$HOME/bin: install it or upload $APK and $SUM by hand" >&2
  exit 1
}

if ! "$GH" release view "$TAG" >/dev/null 2>&1; then
  NOTES="$(mktemp)"
  trap 'rm -f "$NOTES"' EXIT
  # the release notes are the section of CHANGELOG.md for this version
  awk -v v="$VER" '
    $0 ~ "^## " v "[[:space:]]*$" { on = 1; next }
    on && /^## / { exit }
    on { print }
  ' "$ROOT/CHANGELOG.md" > "$NOTES"
  [ -s "$NOTES" ] || echo "Mobin Studio $VER" > "$NOTES"
  # in CI the tag must point at the commit that was just built
  TARGET=""
  [ -n "${GITHUB_SHA:-}" ] && TARGET="--target $GITHUB_SHA"
  echo "creating release $TAG"
  "$GH" release create "$TAG" --title "Mobin Studio $VER" --notes-file "$NOTES" $TARGET
fi

echo "uploading to $TAG"
"$GH" release upload "$TAG" "$APK" "$SUM" --clobber
"$GH" release view "$TAG" --json assets --jq '.assets[].name'
