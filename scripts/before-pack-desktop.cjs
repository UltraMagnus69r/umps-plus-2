'use strict'

const { spawnSync } = require('node:child_process')
const path = require('node:path')

module.exports = async function beforePack() {
  const script = path.join(__dirname, 'assert-desktop-deps.cjs')
  const result = spawnSync(process.execPath, [script], { stdio: 'inherit' })
  if (result.status !== 0) {
    throw new Error('beforePack: production desktop dependencies are missing')
  }
}
