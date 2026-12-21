'use strict'

/**
 * Fail if a packaged app.asar is missing electron-updater or any declared
 * production dependency. Used by electron-builder afterPack and as a
 * post-build check for linux/win unpacked trees.
 */
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '..')
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))

function loadAsar() {
  try {
    return require('@electron/asar')
  } catch (error) {
    throw new Error(
      `Cannot load @electron/asar (install electron-builder / npm ci first): ${error instanceof Error ? error.message : error}`,
    )
  }
}

function normalizeAsarPath(entry) {
  return String(entry).replace(/\\/g, '/').replace(/^\/+/, '')
}

function asarHas(entries, relativePath) {
  const want = relativePath.replace(/\\/g, '/')
  return entries.some((entry) => {
    const normalized = normalizeAsarPath(entry)
    return normalized === want || normalized.startsWith(`${want}/`)
  })
}

function defaultAsarCandidates() {
  const outDir = path.join(root, pkg.build?.directories?.output || 'dist-desktop')
  return [
    path.join(outDir, 'linux-unpacked', 'resources', 'app.asar'),
    path.join(outDir, 'win-unpacked', 'resources', 'app.asar'),
  ]
}

function resolveAsarPaths(argvPaths) {
  if (argvPaths.length > 0) return argvPaths.map((p) => path.resolve(p))
  return defaultAsarCandidates().filter((p) => fs.existsSync(p))
}

function checkAsar(asarPath) {
  if (!fs.existsSync(asarPath)) {
    throw new Error(`app.asar not found: ${asarPath}`)
  }

  const asar = loadAsar()
  const entries = asar.listPackage(asarPath)
  const missing = []

  if (!asarHas(entries, 'electron/main.cjs')) {
    missing.push('electron/main.cjs')
  }
  if (!asarHas(entries, 'node_modules/electron-updater/package.json')) {
    missing.push('node_modules/electron-updater')
  }
  if (!asarHas(entries, 'node_modules/electron-updater/out/main.js')) {
    missing.push('node_modules/electron-updater/out/main.js')
  }
  if (!asarHas(entries, 'node_modules/builder-util-runtime/package.json')) {
    missing.push('node_modules/builder-util-runtime (electron-updater runtime dep)')
  }

  for (const name of Object.keys(pkg.dependencies || {})) {
    const pkgJson = `node_modules/${name}/package.json`
    if (!asarHas(entries, pkgJson)) {
      missing.push(pkgJson)
    }
  }

  const uniqueMissing = [...new Set(missing)]
  if (uniqueMissing.length > 0) {
    const err = new Error(
      `${asarPath} is missing required desktop modules:\n  - ${uniqueMissing.join('\n  - ')}`,
    )
    err.missing = uniqueMissing
    throw err
  }

  const topLevel = new Set()
  for (const entry of entries) {
    const match = normalizeAsarPath(entry).match(/^node_modules\/([^/]+)/)
    if (match) topLevel.add(match[1])
  }

  return {
    asarPath,
    bytes: fs.statSync(asarPath).size,
    topLevelNodeModules: topLevel.size,
    electronUpdater: true,
  }
}

function main() {
  const asarPaths = resolveAsarPaths(process.argv.slice(2))
  if (asarPaths.length === 0) {
    console.error('No app.asar found. Pass a path or pack linux-unpacked / win-unpacked first.')
    process.exit(1)
  }

  for (const asarPath of asarPaths) {
    const result = checkAsar(asarPath)
    console.log(
      `asar check passed: ${result.asarPath} (${result.bytes} bytes, ${result.topLevelNodeModules} top-level node_modules, electron-updater present)`,
    )
  }
}

if (require.main === module) {
  try {
    main()
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  }
}

module.exports = { checkAsar, resolveAsarPaths }
