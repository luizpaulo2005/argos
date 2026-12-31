import { useMaterialColors } from '@expo/ui/jetpack-compose'
import { DarkTheme, DefaultTheme, type Theme } from 'expo-router'
import type { NativeTabsProps } from 'expo-router/native-tabs'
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

// sem isto a barra usa as cores do papel de parede e esconde os rótulos
const useBarraAbas = (): Partial<NativeTabsProps> => {
  const material = useMaterialColors({ seedColor: brand })

  return {
    backgroundColor: material.surfaceContainer,
    indicatorColor: material.secondaryContainer,
    labelVisibilityMode: 'labeled',
  }
}

export { useAppTheme, useBarraAbas }
