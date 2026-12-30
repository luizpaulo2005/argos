import { useState } from 'react'

import {
  getThemePreference,
  setThemePreference,
  type ThemePreference,
} from '@/lib/theme-options'

const useThemePreference = () => {
  const [preference, setPreference] = useState(getThemePreference)

  const changePreference = (value: ThemePreference) => {
    setThemePreference(value)
    setPreference(value)
  }

  return [preference, changePreference] as const
}

export { useThemePreference }
