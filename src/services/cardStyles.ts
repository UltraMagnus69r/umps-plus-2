import type { CardData } from '../store/useCardStore'

// Deliberately opt in individual fields. New card content must never travel with a style.
export const styleGroups = {
  Typography: [
    'secondaryNameTypography', 'nameTypography', 'typeTypography', 'rulesTypography',
    'flavorTypography', 'ptTypography', 'metadataTypography', 'sagaChapterTypography',
    'secondaryNameFontSize', 'secondaryNameItalic', 'secondaryNameLightText',
    'secondaryNameAlign', 'manaSymbolSet', 'readability', 'rulesFogOpacity',
  ],
  Borders: [
    'innerBorderEnabled', 'innerBorderOpacity', 'innerBorderBackground', 'outerBorderColor',
    'outerBorderFrameTexture', 'outerBorderFrameTextureOpacity', 'selectedTexture',
    'textureOpacity', 'textureSettings', 'bleedFillColor',
  ],
  Panels: [
    'rulesTextBoxTexture', 'rulesTextBoxTextureOpacity', 'rulesPanelTransparent',
    'rulesPanelOpacity', 'rulesPanelMaterial', 'rulesTextBoxColor', 'nameBoxColor',
    'typeLineBoxColor', 'ptBoxColor', 'nameBarShape', 'typeBarShape', 'ptBarShape',
    'bezierPlateEnabled', 'panelFrostEnabled', 'panelFrostOpacity', 'borderlessRulesBacking',
    'borderlessRulesOpacity', 'preModernRulesTextBoxId', 'spellTextBoxId',
    'nameBoxGradientEnabled', 'nameBoxGradientDirection', 'nameBoxGradientSaturation', 'nameBoxGradientReversed',
    'typeLineBoxGradientEnabled', 'typeLineBoxGradientDirection', 'typeLineBoxGradientSaturation', 'typeLineBoxGradientReversed',
    'rulesTextBoxGradientEnabled', 'rulesTextBoxGradientDirection', 'rulesTextBoxGradientSaturation', 'rulesTextBoxGradientReversed',
    'ptBoxGradientEnabled', 'ptBoxGradientDirection', 'ptBoxGradientSaturation', 'ptBoxGradientReversed',
    'secondaryNamePlate', 'secondaryNameAttachedPlate', 'secondaryNamePlateShape', 'secondaryNameBackground',
  ],
} as const satisfies Record<string, readonly (keyof CardData)[]>

export type Group = keyof typeof styleGroups
export const groups = Object.keys(styleGroups) as Group[]
export type Style = { name: string; layout: CardData['layout']; values: Partial<CardData> }

export function selectStyle(data: Partial<CardData>, selected: Group[]) {
  return structuredClone(Object.fromEntries(selected.flatMap(g => styleGroups[g].flatMap(
    key => data[key] === undefined ? [] : [[key, data[key]]],
  )))) as Partial<CardData>
}

// Store separately from autosave so resetting a card never removes saved styles.
export function styleLibrary<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>, database = "pipmint-styles") {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open(database, 1)
    open.onupgradeneeded = () => open.result.createObjectStore('styles', { keyPath: 'name' })
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      try {
        const tx = db.transaction('styles', mode)
        tx.onabort = () => reject(tx.error)
        const request = action(tx.objectStore('styles'))
        tx.oncomplete = () => resolve(request.result)
      } catch (error) { reject(error) }
      finally { db.close() }
    }
  })
}
