import { Host } from '@expo/ui/jetpack-compose'
import type { ComponentProps } from 'react'
import { useColorScheme } from 'react-native'

import { brand } from '@/lib/brand'

const ComposeHost = (props: ComponentProps<typeof Host>) => {
  const colorScheme = useColorScheme()

  return (
    <Host seedColor={brand} colorScheme={colorScheme ?? undefined} {...props} />
  )
}

export { ComposeHost }
