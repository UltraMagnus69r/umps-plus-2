# PipMint desktop (no login)

PipMint’s studio ships as a local Electron app. It does **not** use Cloudflare Access, a website login, or the OpenAI Generate Art password. Those only apply to https://pipmint.geektechnow.com. Generate Art stays on the website; the desktop app uses **upload** for artwork.

Installers are local files (not store publish). Attach them to a [GitHub Release](https://github.com/UltraMagnus69r/umps-plus-2/releases) so Help → Check for Updates can find them.

## Fedora

```bash
sudo dnf install ./PipMint-0.5.0.x86_64.rpm
pipmint
```

Or open the RPM in GNOME Software.

## Bazzite (rpm-ostree)

Layer the same RPM, then reboot:

```bash
rpm-ostree install ./PipMint-0.5.0.x86_64.rpm
systemctl reboot
```

Unsigned local RPMs may need `--uninstall-allow-unsigned` / distrobox if ostree policy blocks the layer. After install, launch **PipMint** from the app grid.

## Windows

Run `PipMint-Setup-0.5.0.exe` (NSIS). Shortcuts go on the desktop and Start menu. `PipMint-Portable-0.5.0.exe` needs no install.

SmartScreen may warn on an unsigned build — More info → Run anyway.

## Custom assets (permanent)

### Native file dialogs (Wayland / KDE)

Desktop builds open art, JSON, and asset pickers with Electron `dialog.showOpenDialog` (preload IPC) instead of HTML `<input type="file">`. That avoids Chromium’s XDG FileChooser portal soft-hang on KDE Plasma Wayland (`QWindow::fromWinId` / foreign-window failures). The browser / Vite path still uses a transient file input.

**File → Settings** (Ctrl+, / Cmd+,) opens uploads for outer borders, inner borders, watermarks, and expansion symbols. Files are stored under the Electron `userData` folder:

`<userData>/custom-assets/{outer-borders,inner-borders,watermarks,expansion-symbols}/`

plus `manifest.json`. On Linux that is typically `~/.config/PipMint/custom-assets/` (product name from electron-builder). Uploads appear under a **CUSTOM** section in those studio pickers. PKMN layouts are not affected. No website login is required.

## Updates

1. Publish a GitHub Release whose tag matches `package.json` (example: `v0.5.0`) and attach `PipMint-Setup-*.exe`, `PipMint-*.x86_64.rpm`, plus the `latest.yml` / `latest-linux.yml` files electron-builder writes next to them.
2. **Windows Setup:** Help → Check for Updates uses `electron-updater` against that release. It can download and restart to install.
3. **Fedora / Bazzite:** the same menu opens GitHub Releases. Install the newer RPM with `dnf install ./…rpm` or `rpm-ostree upgrade` / re-layer. RPM auto-install inside Electron is unreliable on ostree, so the download page is the supported Linux path.
4. Packaged apps also check quietly a few seconds after launch. A failure does not block the studio.

## Build from this tree

```bash
npm install
npm run desktop:linux   # .rpm + .deb → dist-desktop/
npm run desktop:win     # NSIS + portable + zip (needs Wine on Linux)
```

Packaging fails if production dependencies (especially `electron-updater`) are missing from `app.asar`. `electron/main.cjs` loads that module at startup.

Linux RPM artifact path after a successful build:

`dist-desktop/PipMint-0.5.10.x86_64.rpm`

(also `dist-desktop/pipmint_0.5.10_amd64.deb`, plus Windows artifacts when those targets are built).

On Fedora without Wine, package the Windows tree then wrap NSIS in a container:

```bash
npx electron-builder --win zip --publish never
podman run --rm --security-opt label=disable -v "$PWD":/project:Z -w /project \
  docker.io/electronuserland/builder:20-wine \
  bash -lc 'npx electron-builder --win nsis portable --prepackaged dist-desktop/win-unpacked --publish never'
```

Web-only: `npm run dev` → http://localhost:5173/
