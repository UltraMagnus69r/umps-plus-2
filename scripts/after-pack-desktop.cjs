'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { checkAsar } = require('./check-desktop-asar.cjs')

function resolvePackedAsar(context) {
  const candidates = [
    path.join(context.appOutDir, 'resources', 'app.asar'),
    path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`, 'Contents', 'Resources', 'app.asar'),
  ]
  return candidates.find((candidate) => fs.existsSync(candidate))
}

module.exports = async function afterPack(context) {
  const asarPath = resolvePackedAsar(context)
  if (!asarPath) {
    throw new Error(`afterPack: app.asar not found under ${context.appOutDir}`)
  }
  const result = checkAsar(asarPath)
  console.log(
    `  • asar check passed  electron-updater=present  topLevelNodeModules=${result.topLevelNodeModules}  file=${result.asarPath}`,
  )
}
