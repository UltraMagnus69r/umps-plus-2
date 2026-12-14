'use strict'

const { contextBridge, ipcRenderer } = require('electron')

/**
 * Desktop bridge for permanent custom assets (userData), File → Settings,
 * and native open-file dialogs (avoids Chromium XDG FileChooser on Wayland/KDE).
 * Renderer never gets Node; IPC only.
 */
contextBridge.exposeInMainWorld('pipmintDesktop', {
  isDesktop: true,
  onOpenSettings(handler) {
    if (typeof handler !== 'function') return () => {}
    const listener = () => {
      try {
        handler()
      } catch (error) {
        console.error('[pipmintDesktop] open-settings handler failed', error)
      }
    }
    ipcRenderer.on('pipmint:open-settings', listener)
    return () => ipcRenderer.removeListener('pipmint:open-settings', listener)
  },
  listCustomAssets() {
    return ipcRenderer.invoke('pipmint:custom-assets-list')
  },
  addCustomAsset(payload) {
    return ipcRenderer.invoke('pipmint:custom-assets-add', payload)
  },
  removeCustomAsset(payload) {
    return ipcRenderer.invoke('pipmint:custom-assets-remove', payload)
  },
  getUserDataPath() {
    return ipcRenderer.invoke('pipmint:user-data-path')
  },
  showOpenDialog(options) {
    return ipcRenderer.invoke('pipmint:show-open-dialog', options)
  },
})
