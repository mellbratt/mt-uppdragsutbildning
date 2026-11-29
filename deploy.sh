#!/bin/sh
# Bygger sajten lokalt och publicerar dist/ på grenen gh-pages.
# Kursfilerna (kurser/*.md) hamnar aldrig i git. Bara den färdiga sajten publiceras.
set -e
cd "$(dirname "$0")"
node build.js
REMOTE=$(git remote get-url origin)
TMP=$(mktemp -d)
cp -R dist/. "$TMP"
cd "$TMP"
git init -q -b gh-pages
git add -A
git -c user.name="$(git -C "$OLDPWD" config user.name)" -c user.email="$(git -C "$OLDPWD" config user.email)" commit -qm "Publicera sajten $(date '+%Y-%m-%d %H:%M')"
git push -q -f "$REMOTE" gh-pages
cd - >/dev/null
rm -rf "$TMP"
echo "Publicerat till gh-pages."
