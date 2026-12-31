import { DarkTheme, DefaultTheme, type Theme } from 'expo-router'
import type { NativeTabsProps } from 'expo-router/native-tabs'
import { DynamicColorIOS, Platform, useColorScheme } from 'react-native'

import { brand, brandDark } from '@/lib/brand'

const primary =
  Platform.OS === 'ios'
    ? DynamicColorIOS({ light: brand, dark: brandDark })
    : brand

const useAppTheme = (): Theme => {
  const base = useColorScheme() === 'dark' ? DarkTheme : DefaultTheme

  return { ...base, colors: { ...base.colors, primary } }
}

// no iOS a barra de abas fica com o Liquid Glass do sistema
const useBarraAbas = (): Partial<NativeTabsProps> => ({})

export { useAppTheme, useBarraAbas }
