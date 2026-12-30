#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
v=$(node -p "require('./package.json').version")
d=$PWD/dist-desktop
app=$d/linux-unpacked
if [[ $# == 0 ]]; then
  node scripts/check-site.mjs
  npm run build
  node_modules/.bin/electron-builder --linux deb rpm AppImage --x64 --publish never
  npm run build:web -- --outDir "dist-desktop/web-$v"
elif [[ $1 != --verify ]]; then
  exit 2
fi
test "$(node -p "JSON.parse(require('@electron/asar').extractFile('dist-desktop/linux-unpacked/resources/app.asar','package.json')).version")" = "$v"
out=$d/linux-$v
mkdir -p "$out"
tmp=$(mktemp -d "$d/stage.XXXXXXXX")
trap 'rm -rf -- "$tmp"' EXIT
base=PipMint-$v-x86_64
arch=pipmint-$v-1-x86_64.pkg
if [[ ${1:-} != --verify ]]; then
cp -a --reflink=auto "$app" "$tmp/$base"
printf tar >"$tmp/$base/resources/package-type"
tar --owner=0 --group=0 --numeric-owner -cf "$out/$base.tar" -C "$tmp" "$base"
zstd -q -f -T4 "$out/$base.tar"
mkdir -p "$tmp/opt" "$tmp/usr/bin" "$tmp/usr/share/applications"
mv "$tmp/$base" "$tmp/opt/PipMint"
printf pacman >"$tmp/opt/PipMint/resources/package-type"
ln -s /opt/PipMint/pipmint "$tmp/usr/bin/pipmint"
install -Dm644 build/icons/512x512.png "$tmp/usr/share/icons/hicolor/512x512/apps/pipmint.png"
cat >"$tmp/usr/share/applications/pipmint.desktop" <<DESKTOP
[Desktop Entry]
Name=PipMint
Type=Application
Exec=/opt/PipMint/pipmint
Icon=pipmint
Categories=Graphics;
Terminal=false
DESKTOP
cat >"$tmp/.PKGINFO" <<INFO
pkgname = pipmint
pkgbase = pipmint
pkgver = $v-1
pkgdesc = PipMint Custom Card Creator
url = https://github.com/UltraMagnus69r/umps-plus-2
builddate = $(date +%s)
packager = UltraMagnus
size = $(du -sb "$tmp/opt" "$tmp/usr" | awk '{s+=$1}END{print s}')
arch = x86_64
INFO
for dep in gtk3 nss alsa-lib libxss libxtst libnotify libdrm mesa libxkbcommon libxrandr libxdamage libxcomposite libcups; do
  echo "depend = $dep" >>"$tmp/.PKGINFO"
done
tar --owner=0 --group=0 --numeric-owner -cf "$out/$arch" -C "$tmp" .PKGINFO opt usr
zstd -q -f -T4 "$out/$arch" -o "$out/$arch.tar.zst"
fi
rpm=PipMint-$v.x86_64.rpm
deb=pipmint_${v}_amd64.deb
image=PipMint-$v.AppImage
cp --reflink=auto "$d/$rpm" "$d/$deb" "$d/$image" "$out/"
expected=$(sha256sum "$app/resources/app.asar" | cut -d' ' -f1)
check_app() { test "$(sha256sum | cut -d' ' -f1)" = "$expected"; }
cp scripts/linux-install.txt "$out/INSTALL.txt"
cd "$out"
test "$(rpm -qp --qf '%{VERSION}' "$rpm")" = "$v"
test "$(dpkg-deb -f "$deb" Version)" = "$v"
rpm2cpio "$rpm" | cpio -i --quiet --to-stdout './opt/PipMint/resources/app.asar' | check_app
dpkg-deb --fsys-tarfile "$deb" | tar -xOf - ./opt/PipMint/resources/app.asar | check_app
(cd "$tmp" && "$out/$image" --appimage-extract 'resources/app.asar' >/dev/null)
check_app <"$tmp/squashfs-root/resources/app.asar"
tar -xOf "$arch" opt/PipMint/resources/app.asar | check_app
tar -xOf "$base.tar" "$base/resources/app.asar" | check_app
zstd -dc "$arch.tar.zst" | cmp - "$arch"
zstd -dc "$base.tar.zst" | cmp - "$base.tar"
sha256sum INSTALL.txt "$rpm" "$deb" "$image" "$arch" "$arch.tar.zst" "$base.tar" "$base.tar.zst" > SHA256SUMS
