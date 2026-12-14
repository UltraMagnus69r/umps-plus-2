# PipMint

**PipMint · Custom Card Creator** (v0.5.0)

Custom Magic-style card studio for web, desktop (Electron), and Android (Capacitor).

The **desktop app does not require a login**. Cloudflare Access and the Generate Art password apply only to the hosted site.

## Get installers

Prebuilt packages go on **[GitHub Releases](https://github.com/UltraMagnus69r/umps-plus-2/releases)** (too large for the git tree). See [DESKTOP.md](DESKTOP.md) for Fedora, Bazzite, Windows, and how updates work.

| File | Platform |
|------|----------|
| `PipMint-Setup-0.5.0.exe` | Windows installer |
| `PipMint-Portable-0.5.0.exe` | Windows portable (no install) |
| `PipMint-0.5.0.x86_64.rpm` | Fedora / Bazzite / RHEL |
| `pipmint_0.5.0_amd64.deb` | Debian / Ubuntu (when built) |

**Fedora:** `sudo dnf install ./PipMint-0.5.0.x86_64.rpm`

**Bazzite:** `rpm-ostree install ./PipMint-0.5.0.x86_64.rpm` then reboot.

**Windows:** run `PipMint-Setup-0.5.0.exe`, or use the portable `.exe`.

Linux build output (local): `dist-desktop/PipMint-0.5.0.x86_64.rpm`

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
npm run desktop:linux   # .deb + .rpm
npm run desktop:win     # NSIS + portable + zip
npm run android:apk     # Capacitor debug APK
```

Requires Node.js 18+ (Electron / Android tooling as documented in each script).
