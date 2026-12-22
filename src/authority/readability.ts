export const treatments = {
  none: 'None', auto: 'Adaptive ink', shadow: 'Soft shadow', gradient: 'Feathered gradient',
  outline: 'Micro-outline', glass: 'Frosted glass', fog: 'Fog', blend: 'Adaptive ink + gradient + shadow',
}
export const textFields = {
  name: 'Card name', secondary: 'Secondary name', type: 'Type line',
  rules: 'Rules', flavor: 'Flavor', pt: 'Power / toughness',
}
export type TextField = keyof typeof textFields
export type Treatment = keyof typeof treatments
export type Readability = Partial<Record<TextField, Treatment>>
export const defaultTreatment: Treatment = 'blend'

export function readTreatments(input: unknown): Record<TextField, Treatment> {
  const result: Record<TextField, Treatment> = {
    name: defaultTreatment, secondary: defaultTreatment, type: defaultTreatment,
    rules: defaultTreatment, flavor: defaultTreatment, pt: defaultTreatment,
  }
  if (!input || typeof input !== 'object') return result
  for (const key of Object.keys(textFields) as TextField[]) {
    const value = (input as Readability)[key]
    if (typeof value === 'string' && Object.prototype.hasOwnProperty.call(treatments, value)) result[key] = value
  }
  return result
}
