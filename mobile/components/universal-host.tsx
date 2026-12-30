import { Host } from '@expo/ui'
import { useTheme } from 'expo-router'
import type { ComponentProps } from 'react'
import { useColorScheme } from 'react-native'

const UniversalHost = (props: ComponentProps<typeof Host>) => {
  const { colors } = useTheme()
  const colorScheme = useColorScheme()

  return (
    <Host
      seedColor={colors.primary}
      colorScheme={colorScheme ?? undefined}
      {...props}
    />
  )
}

export { UniversalHost }
