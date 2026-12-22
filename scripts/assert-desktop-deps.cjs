'use strict'

/**
 * Fail the desktop pack if production dependencies required at Electron runtime
 * are not installed. electron-builder 26.15.3 only warns when a declared
 * dependency is missing (`cannot find path for dependency`) and still writes
 * app.asar — which is how PipMint 0.5.2 shipped without electron-updater.
 */
const fs = require('node:fs')
const path = require('node:path')
const { createRequire } = require('node:module')

const root = path.resolve(__dirname, '..')
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const req = createRequire(path.join(root, 'package.json'))

const declared = Object.keys(pkg.dependencies || {})
if (!declared.includes('electron-updater')) {
  console.error('package.json dependencies must include electron-updater (electron/main.cjs require).')
  process.exit(1)
}

const missing = []
for (const name of declared) {
  try {
    req.resolve(`${name}/package.json`)
  } catch {
    try {
      req.resolve(name)
    } catch {
      missing.push(name)
    }
  }
}

if (missing.length > 0) {
  console.error('Desktop packaging needs these production dependencies installed:')
  for (const name of missing) console.error(`  - ${name}`)
  console.error('Run npm ci (include production deps) before electron-builder.')
  process.exit(1)
}

console.log(`Desktop production dependencies present (${declared.length}), including electron-updater.`)
