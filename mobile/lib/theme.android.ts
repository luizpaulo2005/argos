import { useMaterialColors } from '@expo/ui/jetpack-compose'
import { DarkTheme, DefaultTheme, type Theme } from 'expo-router'
import { useColorScheme } from 'react-native'

import { brand } from '@/lib/brand'

const useAppTheme = (): Theme => {
  const colorScheme = useColorScheme()
  const base = colorScheme === 'dark' ? DarkTheme : DefaultTheme
  const material = useMaterialColors({
    seedColor: brand,
    colorScheme: colorScheme ?? undefined,
  })

  return {
    ...base,
    colors: {
      primary: material.primary,
      background: material.surface,
      card: material.surfaceContainer,
      text: material.onSurface,
      border: material.outlineVariant,
      notification: material.error,
    },
  }
}

export { useAppTheme }
