import { defaultCardData } from '../store/useCardStore'
import { useCustomAssetsStore } from '../store/useCustomAssetsStore'
import { offerDownload } from '../utils/offerDownload'
import { encodeCustomAssetValue, parseCustomAssetValue } from './customAssets/customAssetAuthority'
import { groups, selectStyle, styleLibrary, type Style } from './cardStyles'

function references(styles: Style[]) {
  const refs = new Set<string>()
  JSON.stringify(styles.map(s => s.values), (_, v) => {
    if (parseCustomAssetValue(v)) refs.add(v)
    return v
  })
  return refs
}

export async function exportPack(styles: Style[]) {
  const assets: Record<string, string> = {}
  for (const ref of references(styles)) {
    const src = useCustomAssetsStore.getState().resolveSrc(ref)
    if (!src) throw Error('A custom asset is missing. Restore it in Settings before exporting.')
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.src = src
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    canvas.getContext('2d')!.drawImage(image, 0, 0)
    assets[ref] = canvas.toDataURL()
  }
  const blob = new Blob([JSON.stringify({ format: 'pipmint-styles', version: 1, styles, assets })], { type: 'application/json' })
  if (blob.size > 100 * 1024 ** 2 || styles.length > 500) throw Error('Export a smaller pack (up to 500 styles and 100 MB).')
  await offerDownload(blob, 'PipMint-styles.json')
}

function validate(value: unknown, fallback: unknown): boolean {
  if (typeof value !== typeof fallback) return false
  if (typeof value === 'string') return value.length <= 1024 && !/^(?:https?:|file:|javascript:|data:|blob:|\/\/)/i.test(value.trim())
  if (typeof value === 'number') return Number.isFinite(value)
  if (typeof value === 'boolean') return true
  if (!value || !fallback || typeof value !== 'object' || typeof fallback !== 'object') return false
  const example = fallback as Record<string, unknown>
  return Object.keys(value).length === Object.keys(example).length &&
    Object.entries(value).every(([k,v]) => Object.hasOwn(example,k) && validate(v,example[k]))
}

export async function importPack(file: File, existing: Style[]) {
  if (file.size > 100 * 1024 ** 2) throw Error('Pack exceeds 100 MB.')
  const pack = JSON.parse(await file.text())
  if (pack?.format !== 'pipmint-styles' || pack.version !== 1 || !Array.isArray(pack.styles) ||
      !pack.styles.length || pack.styles.length > 500) throw Error('Choose a version 1 PipMint style pack.')
  const names = new Set(existing.map(s => s.name))
  const styles: Style[] = pack.styles.map((s: Style) => {
    if (typeof s?.name !== 'string' || !s.name.trim() || s.name.length > 64 ||
        typeof s.layout?.family !== 'string' || typeof s.layout.variant !== 'string' || !s.values) throw Error('Invalid style.')
    const values = selectStyle(s.values, groups)
    if (!Object.keys(values).length || !Object.entries(values).every(([k,v]) => validate(v, defaultCardData[k as keyof typeof defaultCardData]))) {
      throw Error('Invalid style settings. No styles imported.')
    }
    let name = s.name.trim()
    for (let i = 2; names.has(name); i++) name = s.name.trim().slice(0,54) + ' (' + i + ')'
    names.add(name)
    return { name, layout: { family: s.layout.family, variant: s.layout.variant }, values }
  })
  const replacements = new Map<string,string>()
  const added = []
  try {
    for (const ref of references(styles)) {
      const data = pack.assets?.[ref]
      if (typeof data !== 'string' || !/^data:image\/png;base64,[a-zA-Z0-9+/]+=*$/.test(data)) throw Error('Missing or invalid border image.')
      const image = new Image()
      image.src = data
      await image.decode()
      const {kind} = parseCustomAssetValue(ref)!
      if (kind !== 'inner-borders' && kind !== 'outer-borders') throw Error('Unexpected asset type.')
      const blob = await (await fetch(data)).blob()
      const record = await useCustomAssetsStore.getState().upload(kind, new File([blob], 'Style border.png', {type:'image/png'}))
      if (!record) throw Error('Could not save border image.')
      added.push(record)
      replacements.set(ref,encodeCustomAssetValue(kind,record.id))
    }
    await styleLibrary('readwrite', store => {
      for (const s of styles) {
        s.values = JSON.parse(JSON.stringify(s.values), (_, v) => replacements.get(v) ?? v)
        store.add(s)
      }
      return store.count()
    })
    return styles
  } catch (error) {
    for (const record of added) await useCustomAssetsStore.getState().remove(record.kind, record.id)
    throw error
  }
}
