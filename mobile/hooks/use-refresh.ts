import * as Haptics from 'expo-haptics'
import { useState } from 'react'

const useRefresh = (refetch: () => Promise<unknown>) => {
  const [isRefreshing, setIsRefreshing] = useState(false)

  const refresh = async () => {
    setIsRefreshing(true)
    try {
      await refetch()
    } finally {
      setIsRefreshing(false)
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    }
  }

  return { isRefreshing, refresh }
}

export { useRefresh }
