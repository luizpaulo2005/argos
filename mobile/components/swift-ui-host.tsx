import { Host } from '@expo/ui/swift-ui'
import { useTheme } from 'expo-router'
import type { ComponentProps } from 'react'
import { useColorScheme } from 'react-native'

const SwiftUIHost = (props: ComponentProps<typeof Host>) => {
  const { colors } = useTheme()
  const colorScheme = useColorScheme()
  const resolvedColorScheme =
    colorScheme === 'light' || colorScheme === 'dark' ? colorScheme : undefined

  return (
    <Host
      seedColor={colors.primary}
      colorScheme={resolvedColorScheme}
      {...props}
    />
  )
}

export { SwiftUIHost }
