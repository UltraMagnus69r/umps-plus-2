export const PAIRED_FACE_RENDER_PARAM = '_pipmintFaceRender'

export const isPairedFaceRenderFrame =
  typeof window !== 'undefined' && window.parent !== window &&
  new URLSearchParams(window.location.search).get(PAIRED_FACE_RENDER_PARAM) === '1'
