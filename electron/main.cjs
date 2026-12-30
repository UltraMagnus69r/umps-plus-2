const { app, BrowserWindow, Menu, dialog, shell, protocol, net, ipcMain } = require('electron')
const { autoUpdater } = require('electron-updater')
const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

/**
 * Root-absolute asset URLs (`/fonts/...`, `/mana/...`, `/premodern-rules-textbox/...`)
 * match Capacitor's https://localhost scheme. loadFile(file://) resolves those to the
 * OS filesystem root and breaks Konva frames, mana pips, and @font-face. Serve dist/
 * under a privileged custom protocol so absolute paths work like the web/Android builds.
 *
 * Permanent custom assets live under userData/custom-assets/ and are served at
 * umps://localhost/__user-assets/<kind>/<file>.
 */
const SCHEME = 'umps'
const RELEASES_URL = 'https://github.com/UltraMagnus69r/umps-plus-2/releases'
const USER_ASSETS_PREFIX = '/__user-assets/'
const CUSTOM_ASSET_KINDS = ['outer-borders', 'inner-borders', 'watermarks', 'expansion-symbols']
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

function getCustomAssetsRoot() {
  return path.join(app.getPath('userData'), 'custom-assets')
}

function emptyManifest() {
  return {
    'outer-borders': [],
    'inner-borders': [],
    watermarks: [],
    'expansion-symbols': [],
  }
}

function ensureCustomAssetsLayout() {
  const root = getCustomAssetsRoot()
  fs.mkdirSync(root, { recursive: true })
  for (const kind of CUSTOM_ASSET_KINDS) {
    fs.mkdirSync(path.join(root, kind), { recursive: true })
  }
  const manifestPath = path.join(root, 'manifest.json')
  if (!fs.existsSync(manifestPath)) {
    fs.writeFileSync(manifestPath, JSON.stringify(emptyManifest(), null, 2), 'utf8')
  }
  return root
}

function readManifest() {
  ensureCustomAssetsLayout()
  const manifestPath = path.join(getCustomAssetsRoot(), 'manifest.json')
  try {
    const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    const out = emptyManifest()
    for (const kind of CUSTOM_ASSET_KINDS) {
      const list = Array.isArray(raw?.[kind]) ? raw[kind] : []
      out[kind] = list
        .filter((row) => row && typeof row.id === 'string' && typeof row.fileName === 'string')
        .map((row) => ({
          id: row.id,
          kind,
          name: typeof row.name === 'string' && row.name.trim() ? row.name.trim() : 'Custom asset',
          ext: typeof row.ext === 'string' ? row.ext : path.extname(row.fileName).slice(1) || 'png',
          fileName: row.fileName,
          createdAt: typeof row.createdAt === 'number' ? row.createdAt : Date.now(),
          src: `${SCHEME}://localhost${USER_ASSETS_PREFIX}${kind}/${encodeURIComponent(row.fileName)}`,
        }))
        .sort((a, b) => b.createdAt - a.createdAt)
    }
    return out
  } catch {
    return emptyManifest()
  }
}

function writeManifest(manifest) {
  ensureCustomAssetsLayout()
  const slim = emptyManifest()
  for (const kind of CUSTOM_ASSET_KINDS) {
    slim[kind] = (manifest[kind] || []).map((row) => ({
      id: row.id,
      name: row.name,
      ext: row.ext,
      fileName: row.fileName,
      createdAt: row.createdAt,
    }))
  }
  fs.writeFileSync(
    path.join(getCustomAssetsRoot(), 'manifest.json'),
    JSON.stringify(slim, null, 2),
    'utf8',
  )
}

function isSafeAssetFileName(name) {
  return typeof name === 'string' && /^[a-zA-Z0-9._-]+$/.test(name) && !name.includes('..')
}

function resolveUserAssetFile(relPath) {
  const root = path.resolve(getCustomAssetsRoot())
  const resolved = path.resolve(path.join(root, relPath))
  const relative = path.relative(root, resolved)
  if (relative.startsWith('..') || path.isAbsolute(relative)) return null
  return resolved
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
      preload: path.join(__dirname, 'preload.cjs'),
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

function broadcastOpenSettings() {
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send('pipmint:open-settings')
  }
}

function installMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Settings…',
          accelerator: process.platform === 'darwin' ? 'Cmd+,' : 'Ctrl+,',
          click: () => broadcastOpenSettings(),
        },
        { type: 'separator' },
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
              message: `PipMint ${app.getVersion()} (WIP · local testing)`,
              detail: 'Custom Card Creator. This desktop app runs locally and does not require a website login or Cloudflare Access. Custom borders, watermarks, and expansion symbols are stored under this app’s userData folder.',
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
  if (app.getVersion() === "1.0.1") {
    if (userRequested) dialog.showMessageBox({ message: "Local WIP build", detail: "Install test updates manually. Public updates are disabled for this build." })
    return
  }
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

function normalizeOpenFilters(filters) {
  if (!Array.isArray(filters) || filters.length === 0) {
    return [{ name: 'All Files', extensions: ['*'] }]
  }
  return filters
    .filter((row) => row && typeof row.name === 'string' && Array.isArray(row.extensions))
    .map((row) => ({
      name: row.name,
      extensions: row.extensions
        .map((ext) => String(ext).toLowerCase().replace(/^\./, '').replace(/[^a-z0-9*]/g, ''))
        .filter(Boolean),
    }))
    .filter((row) => row.extensions.length > 0)
}

function registerCustomAssetIpc() {
  ipcMain.handle('pipmint:user-data-path', () => app.getPath('userData'))

  /**
   * Native open dialog — preferred over <input type=file> on Linux Wayland/KDE
   * where Chromium's XDG FileChooser portal cannot parent to Electron windows.
   */
  ipcMain.handle('pipmint:show-open-dialog', async (event, payload) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const multiple = Boolean(payload?.multiple)
    const properties = multiple ? ['openFile', 'multiSelections'] : ['openFile']
    const title =
      typeof payload?.title === 'string' && payload.title.trim()
        ? payload.title.trim()
        : 'Open file'
    const filters = normalizeOpenFilters(payload?.filters)

    const result = await dialog.showOpenDialog(win ?? undefined, {
      title,
      properties,
      filters,
    })

    if (result.canceled || !result.filePaths?.length) {
      return { canceled: true, files: [] }
    }

    const files = []
    for (const filePath of result.filePaths) {
      try {
        const data = fs.readFileSync(filePath)
        files.push({
          name: path.basename(filePath),
          mimeType: mimeFor(filePath),
          data,
        })
      } catch (error) {
        console.error('[pipmint] failed to read picked file', filePath, error)
      }
    }
    return { canceled: files.length === 0, files }
  })

  ipcMain.handle('pipmint:custom-assets-list', () => {
    const manifest = readManifest()
    const out = emptyManifest()
    for (const kind of CUSTOM_ASSET_KINDS) {
      out[kind] = manifest[kind].map(({ id, kind: k, name, ext, createdAt, src }) => ({
        id,
        kind: k,
        name,
        ext,
        createdAt,
        src,
      }))
    }
    return out
  })

  ipcMain.handle('pipmint:custom-assets-add', (_event, payload) => {
    const kind = payload?.kind
    if (!CUSTOM_ASSET_KINDS.includes(kind)) throw new Error('Invalid asset kind')
    const name = typeof payload?.name === 'string' && payload.name.trim() ? payload.name.trim() : 'Custom asset'
    const extRaw = typeof payload?.ext === 'string' ? payload.ext.toLowerCase().replace(/[^a-z0-9]/g, '') : 'png'
    const ext = extRaw || 'png'
    const dataBase64 = typeof payload?.dataBase64 === 'string' ? payload.dataBase64 : ''
    if (!dataBase64) throw new Error('Missing image data')

    ensureCustomAssetsLayout()
    const id = crypto.randomUUID()
    const fileName = `${id}.${ext}`
    if (!isSafeAssetFileName(fileName)) throw new Error('Unsafe file name')
    const dest = path.join(getCustomAssetsRoot(), kind, fileName)
    fs.writeFileSync(dest, Buffer.from(dataBase64, 'base64'))

    const manifest = readManifest()
    const record = {
      id,
      kind,
      name,
      ext,
      fileName,
      createdAt: Date.now(),
      src: `${SCHEME}://localhost${USER_ASSETS_PREFIX}${kind}/${encodeURIComponent(fileName)}`,
    }
    manifest[kind] = [record, ...manifest[kind].filter((row) => row.id !== id)]
    writeManifest(manifest)
    return {
      id: record.id,
      kind: record.kind,
      name: record.name,
      ext: record.ext,
      createdAt: record.createdAt,
      src: record.src,
    }
  })

  ipcMain.handle('pipmint:custom-assets-remove', (_event, payload) => {
    const kind = payload?.kind
    const id = payload?.id
    if (!CUSTOM_ASSET_KINDS.includes(kind) || typeof id !== 'string') return false
    const manifest = readManifest()
    const existing = manifest[kind].find((row) => row.id === id)
    if (!existing) return false
    const filePath = path.join(getCustomAssetsRoot(), kind, existing.fileName)
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
    } catch {
      /* ignore missing file */
    }
    manifest[kind] = manifest[kind].filter((row) => row.id !== id)
    writeManifest(manifest)
    return true
  })
}

app.whenReady().then(() => {
  const distRoot = path.resolve(getDistRoot())
  ensureCustomAssetsLayout()
  registerCustomAssetIpc()

  protocol.handle(SCHEME, async (request) => {
    const { pathname } = new URL(request.url)
    let rel = decodeURIComponent(pathname)
    if (!rel || rel === '/') rel = '/index.html'

    if (rel.startsWith(USER_ASSETS_PREFIX)) {
      const assetRel = rel.slice(USER_ASSETS_PREFIX.length)
      const resolved = resolveUserAssetFile(assetRel)
      if (!resolved) return new Response('Forbidden', { status: 403 })
      let exists = false
      try {
        exists = fs.statSync(resolved).isFile()
      } catch {
        exists = false
      }
      if (!exists) return new Response('Not found', { status: 404 })
      const response = await net.fetch(pathToFileURL(resolved).href)
      const headers = new Headers(response.headers)
      headers.set('Content-Type', mimeFor(resolved))
      return new Response(response.body, { status: response.status, headers })
    }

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
