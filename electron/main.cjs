const { app, BrowserWindow, Menu, dialog, shell, protocol, net } = require('electron')
const { autoUpdater } = require('electron-updater')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

/**
 * Root-absolute asset URLs (`/fonts/...`, `/mana/...`, `/premodern-rules-textbox/...`)
 * match Capacitor's https://localhost scheme. loadFile(file://) resolves those to the
 * OS filesystem root and breaks Konva frames, mana pips, and @font-face. Serve dist/
 * under a privileged custom protocol so absolute paths work like the web/Android builds.
 */
const SCHEME = 'umps'
const RELEASES_URL = 'https://github.com/UltraMagnus69r/umps-plus-2/releases'
const MIME_BY_EXT = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.wasm': 'application/wasm',
}

protocol.registerSchemesAsPrivileged([
  {
    scheme: SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
      bypassCSP: true,
    },
  },
])

const isDev = !app.isPackaged
let userRequestedUpdateCheck = false

function getDistRoot() {
  return path.join(__dirname, '..', 'dist')
}

function mimeFor(filePath) {
  return MIME_BY_EXT[path.extname(filePath).toLowerCase()] || 'application/octet-stream'
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 900,
    minHeight: 600,
    title: 'PipMint',
    backgroundColor: '#0a0c0e',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  win.once('ready-to-show', () => win.show())

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  // Load the site root (not /index.html) so BrowserRouter sees pathname "/".
  win.loadURL(`${SCHEME}://localhost/`)

  if (isDev) {
    win.webContents.openDevTools({ mode: 'detach' })
  }
}

function installMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Check for Updates…',
          click: () => checkForUpdates({ userRequested: true }),
        },
        {
          label: 'Download installers (GitHub Releases)',
          click: () => { void shell.openExternal(RELEASES_URL) },
        },
        { type: 'separator' },
        {
          label: 'About PipMint',
          click: () => {
            void dialog.showMessageBox({
              type: 'info',
              title: 'PipMint',
              message: `PipMint ${app.getVersion()}`,
              detail: 'Custom Card Creator. This desktop app runs locally and does not require a website login, Cloudflare Access, or an OpenAI password. Generate Art stays optional on the hosted site.',
            })
          },
        },
      ],
    },
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

function openReleasesFallback(reason) {
  return dialog.showMessageBox({
    type: 'info',
    title: 'PipMint updates',
    message: 'Open GitHub Releases to download the latest installer?',
    detail: reason,
    buttons: ['Open releases', 'Not now'],
    defaultId: 0,
    cancelId: 1,
  }).then(({ response }) => {
    if (response === 0) return shell.openExternal(RELEASES_URL)
  })
}

function configureUpdater() {
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.logger = {
    info: (...args) => console.log('[updater]', ...args),
    warn: (...args) => console.warn('[updater]', ...args),
    error: (...args) => console.error('[updater]', ...args),
    debug: () => {},
  }

  autoUpdater.on('update-available', (info) => {
    const next = info.version || 'a newer version'
    const nsisOnWindows = process.platform === 'win32'
    void dialog.showMessageBox({
      type: 'info',
      title: 'PipMint update',
      message: `PipMint ${next} is available.`,
      detail: `You have ${app.getVersion()}. Windows Setup can download and install this update. Fedora/Bazzite RPM users should install the new .rpm from GitHub Releases (or re-run rpm-ostree install).`,
      buttons: nsisOnWindows ? ['Download update', 'Open releases', 'Later'] : ['Open downloads', 'Later'],
      defaultId: 0,
      cancelId: nsisOnWindows ? 2 : 1,
    }).then(async ({ response }) => {
      if (nsisOnWindows && response === 0) {
        try {
          await autoUpdater.downloadUpdate()
        } catch (error) {
          await openReleasesFallback(error instanceof Error ? error.message : String(error))
        }
        return
      }
      if ((nsisOnWindows && response === 1) || (!nsisOnWindows && response === 0)) {
        await shell.openExternal(RELEASES_URL)
      }
    })
  })

  autoUpdater.on('update-not-available', () => {
    if (!userRequestedUpdateCheck) return
    void dialog.showMessageBox({
      type: 'info',
      title: 'PipMint updates',
      message: `PipMint ${app.getVersion()} is up to date.`,
    })
  })

  autoUpdater.on('update-downloaded', () => {
    void dialog.showMessageBox({
      type: 'info',
      title: 'PipMint update ready',
      message: 'Update downloaded. Restart PipMint to install it.',
      buttons: ['Restart now', 'Later'],
      defaultId: 0,
      cancelId: 1,
    }).then(({ response }) => {
      if (response === 0) autoUpdater.quitAndInstall()
    })
  })

  autoUpdater.on('error', (error) => {
    if (!userRequestedUpdateCheck) return
    void openReleasesFallback(error instanceof Error ? error.message : String(error))
  })
}

function checkForUpdates({ userRequested }) {
  userRequestedUpdateCheck = userRequested
  if (!app.isPackaged) {
    if (userRequested) {
      void dialog.showMessageBox({
        type: 'info',
        title: 'PipMint updates',
        message: 'Update checks run in packaged installs.',
        detail: `This session is unpackaged (${app.getVersion()}). Packaged Windows Setup uses electron-updater against GitHub Releases; Fedora/Bazzite install a newer RPM from the same page.`,
      })
    }
    return
  }
  autoUpdater.checkForUpdates().catch((error) => {
    if (!userRequested) return
    void openReleasesFallback(error instanceof Error ? error.message : String(error))
  })
}

app.whenReady().then(() => {
  const distRoot = path.resolve(getDistRoot())

  protocol.handle(SCHEME, async (request) => {
    const { pathname } = new URL(request.url)
    let rel = decodeURIComponent(pathname)
    if (!rel || rel === '/') rel = '/index.html'

    let resolved = path.resolve(path.join(distRoot, rel))
    const relative = path.relative(distRoot, resolved)
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      return new Response('Forbidden', { status: 403 })
    }

    let exists = false
    try {
      exists = fs.statSync(resolved).isFile()
    } catch {
      exists = false
    }

    if (!exists) {
      const spa = path.join(distRoot, 'index.html')
      const spaRelative = path.relative(distRoot, spa)
      if (spaRelative.startsWith('..') || path.isAbsolute(spaRelative)) {
        return new Response('Forbidden', { status: 403 })
      }
      resolved = spa
    }

    const response = await net.fetch(pathToFileURL(resolved).href)
    const type = mimeFor(resolved)
    const headers = new Headers(response.headers)
    headers.set('Content-Type', type)
    return new Response(response.body, { status: response.status, headers })
  })

  installMenu()
  configureUpdater()
  createWindow()

  if (app.isPackaged) {
    setTimeout(() => checkForUpdates({ userRequested: false }), 12_000)
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
