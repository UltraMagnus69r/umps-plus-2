#!/usr/bin/env bash
# Production release only. Keep previews local with npm run desktop:linux.
set -euo pipefail
cd "$(dirname "$0")/.."
v=$(node -p "require('./package.json').version")
test "$v" = 1.0.0 || { echo "WIP builds are local only. Production publishing disabled." >&2; exit 1; }
tag=linux-$v
rev=$(git rev-parse HEAD)
git diff --quiet HEAD || { echo 'Commit the release changes first.' >&2; exit 1; }
gh auth status
gh api "repos/{owner}/{repo}/commits/$rev" --silent
if git ls-remote --tags origin "refs/tags/$tag" | grep -q .; then
  echo "Already released $tag. Bump the version first." >&2
  exit 1
fi
npm run desktop:linux
web=dist-desktop/web-$v
linux=dist-desktop/linux-$v
wrangler=(npx --yes wrangler@4.169.1)
"${wrangler[@]}" deploy --dry-run --assets "$web"
"${wrangler[@]}" deployments list --name pipmint | tee "dist-desktop/before-$v.log"
git diff --quiet HEAD && test "$rev" = "$(git rev-parse HEAD)" || exit 1
(cd "$linux" && sha256sum -c SHA256SUMS)
gh release create "$tag" --draft --target "$rev" --title "PipMint $v for Linux" --generate-notes "$linux"/*
"${wrangler[@]}" deploy --keep-vars --assets "$web" --message "PipMint $v ($rev)"
"${wrangler[@]}" deployments list --name pipmint | tail -15 | grep -F "PipMint $v ($rev)"
gh release edit "$tag" --draft=false
gh release view "$tag" --json url,assets --jq '.url, .assets[].name'
