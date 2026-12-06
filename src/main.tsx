import React from 'react'
import { isPairedFaceRenderFrame } from './authority/pairedFaceRenderAuthority'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import AppRoutes from './AppRoutes'
import { seedStudioFlowStartOnBoot } from './authority/studioFlowAuthority'
import { applyAppearanceTheme, readStoredAppearanceTheme } from './theme/appearanceTheme'
import './index.css'

// Apply persisted appearance before first paint of React trees (boot script in index.html
// already ran; this keeps module loads / HMR consistent).
applyAppearanceTheme(readStoredAppearanceTheme())

// Every full page load opens Studio at pill 1 Start (collapsed menus).
// Session card-data restore is unchanged; only inspector flow UI is reset.
if (!isPairedFaceRenderFrame) seedStudioFlowStartOnBoot()

if (!isPairedFaceRenderFrame && import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Keep installability wiring silent in production.
    })
  })
}

if (isPairedFaceRenderFrame) {
  void import('./components/renderer/PairedFaceRenderFrame').then(({ installPairedFaceRenderer }) => {
    installPairedFaceRenderer(document.getElementById('root')!)
  })
} else ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  </React.StrictMode>,
)
