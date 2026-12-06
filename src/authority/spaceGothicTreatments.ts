export const SPACE_GOTHIC_TREATMENTS = [
  { id: 'original', label: 'Original' },
  { id: 'runic', label: 'Runic' },
  { id: 'etched-artifact', label: 'Etched Artifact' },
  { id: 'storybook', label: 'Storybook' },
] as const

export type SpaceGothicTreatment = (typeof SPACE_GOTHIC_TREATMENTS)[number]['id']

export function normalizeSpaceGothicTreatment(value: unknown): SpaceGothicTreatment {
  return SPACE_GOTHIC_TREATMENTS.find((option) => option.id === value)?.id ?? 'original'
}

export const SPACE_GOTHIC_TREATMENT_INKS = {
  runic: { dark: '#172922', trim: '#89b191', light: '#e0e9cf', rules: '#e8e9d8' },
  'etched-artifact': { dark: '#252d3c', trim: '#b6c6dc', light: '#e1e8ee', rules: '#e8ebee' },
  storybook: { dark: '#412b44', trim: '#d1a77f', light: '#f4e0bb', rules: '#f7ead4' },
}
