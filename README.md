# PipMint

**PipMint · Custom Card Creator** (1.0.1 WIP)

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
