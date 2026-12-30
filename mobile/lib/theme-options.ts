import * as SecureStore from 'expo-secure-store'
import { Appearance } from 'react-native'

const themeOptions = [
  { label: 'Claro', value: 'light' },
  { label: 'Escuro', value: 'dark' },
  { label: 'Sistema', value: 'unspecified' },
] as const

type ThemePreference = (typeof themeOptions)[number]['value']

const storageKey = 'argos_theme'

const getThemePreference = (): ThemePreference => {
  const stored = SecureStore.getItem(storageKey)

  return (
    themeOptions.find((option) => option.value === stored)?.value ??
    'unspecified'
  )
}

const setThemePreference = (value: ThemePreference) => {
  SecureStore.setItem(storageKey, value)
  Appearance.setColorScheme(value)
}

export {
  getThemePreference,
  setThemePreference,
  type ThemePreference,
  themeOptions,
}
