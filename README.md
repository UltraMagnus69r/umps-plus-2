# PipMint

**PipMint · Custom Card Creator** (1.0.2 WIP)

Development branch. 1.0.0 is the sole public candidate. Use `npm run desktop:wip` for a local RPM. Keep test binaries, tags and web previews out of public releases. See [the roadmap](PipMint-Roadmap.html).
Custom Magic-style card studio for web, desktop (Electron), and Android (Capacitor).

The **desktop app does not require a login**. Cloudflare Access applies only to the hosted site.

## Get installers

Prebuilt packages go on **[GitHub Releases](https://github.com/UltraMagnus69r/umps-plus-2/releases)** (too large for the git tree). See [DESKTOP.md](DESKTOP.md) for Fedora, Bazzite, Windows, and how updates work.

| File | Platform |
|------|----------|
| `PipMint-Setup-*.exe` | Windows installer |
| `PipMint-Portable-*.exe` | Windows portable (no install) |
| `PipMint-1.0.0.x86_64.rpm` | Fedora / Bazzite / RHEL |
| `pipmint_1.0.0_amd64.deb` | Debian / Ubuntu  |
| `PipMint-*.AppImage` | Portable Linux executable |
| `pipmint-*.pkg.tar.zst` or `.pkg` | Arch Linux and derivatives |
| `PipMint-*.tar` or `.tar.zst` | Portable Linux folder |

**Fedora:** `sudo dnf install ./PipMint-1.0.0.x86_64.rpm`

**Bazzite:** `rpm-ostree install ./PipMint-1.0.0.x86_64.rpm` then reboot.

**Windows:** run `PipMint-Setup-*.exe`, or use the portable `.exe`.

Linux build output (local): `dist-desktop/linux-1.0.0/`

Desktop **File → Settings** stores permanent custom borders / watermarks / expansion symbols under Electron `userData/custom-assets/` (no website login).

## Develop from source

```bash
npm install
npm run dev
```

Vite: **http://localhost:5173/**

Production web build:

```bash
npm run build
```

Other packages:

```bash
npm run desktop:linux   # Linux packages and matching web build
npm run desktop:win     # NSIS + portable + zip
npm run android:apk     # Capacitor debug APK
```

Requires Node.js 18+ (Electron / Android tooling as documented in each script).

## 1.0.2 local testing

Open **Frame → Saved styles** in Creator or **Look → Frame → Saved styles** in Advanced. Select a style and enter a new name to rename or duplicate it. Replace uses the current face. Restore recovers the most recently deleted style while the panel remains mounted.

Export pack writes all saved styles and the referenced custom border images as JSON. Import pack adds numbered copies for duplicate names. Packs are limited to 500 styles and 100 MB. Custom border images travel as static PNGs. Card artwork, text, set symbols and watermarks stay with the destination card.

Open **Card library** under Frame or Save. Save current copy captures a thumbnail and a separate editable snapshot. Changes to an opened copy require saving a new copy. Import JSON accepts multiple editable card files, including duplicates. Imported previews use embedded art. Store backups outside the app with the JSON button. Clearing local site data removes the library.

For the browser smoke test, serve the build at http://127.0.0.1:51493 and run `node scripts/check-library.cjs` with Playwright and Chromium available. The test uses a temporary browser profile.
