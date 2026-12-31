import { Stack, ThemeProvider } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { Appearance, Platform } from 'react-native'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { authClient } from '@/auth'
import { useAppTheme } from '@/lib/theme'
import { getThemePreference } from '@/lib/theme-options'
import { QueryProvider } from '@/providers/query'

// sem sessão guardada espera o servidor só um pouco: depois abre o login, que
// avisa que está sem conexão
const ESPERA_SERVIDOR_MS = 3000

SplashScreen.preventAutoHideAsync()
SplashScreen.setOptions({ duration: 400, fade: true })
Appearance.setColorScheme(getThemePreference())

const RootLayoutNav = () => {
  const theme = useAppTheme()
  const insets = useSafeAreaInsets()
  const { data: session, isPending } = authClient.useSession()
  const [esgotouEspera, setEsgotouEspera] = useState(false)
  const [pronto, setPronto] = useState(false)

  // só a primeira consulta segura a splash: no login a sessão é consultada de
  // novo e desmontar as telas apagaria o formulário
  if (!pronto && (!isPending || session || esgotouEspera)) setPronto(true)

  useEffect(() => {
    if (pronto) {
      SplashScreen.hideAsync()
      return
    }
    const espera = setTimeout(() => setEsgotouEspera(true), ESPERA_SERVIDOR_MS)
    return () => clearTimeout(espera)
  }, [pronto])

  if (!pronto) return null

  // offline o useSession devolve a sessão guardada no SecureStore: só vale se
  // ainda estiver no prazo
  const isAuthed =
    !!session && new Date(session.session.expiresAt) > new Date()

  // Android: mesmo destaque do BarraTitulo das abas, sem sombra; o iOS fica com
  // o cabeçalho do sistema
  const cabecalho = Platform.OS === 'android' && {
    headerShadowVisible: false,
    headerStyle: { backgroundColor: theme.colors.background },
    headerTitleStyle: {
      color: theme.colors.primary,
      fontSize: 24,
      fontWeight: '700' as const,
    },
  }

  return (
    <ThemeProvider value={theme}>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { paddingTop: insets.top },
          ...cabecalho,
        }}
      >
        <Stack.Protected guard={isAuthed}>
          <Stack.Screen name="(private)" />
          {/* fora do grupo (private): abre por cima da barra de abas e volta
          para a aba de origem; o cabeçalho nativo cuida do safe area */}
          <Stack.Screen
            name="dispositivo/[id]"
            options={{
              title: 'Dispositivo',
              headerShown: true,
              contentStyle: { paddingTop: 0 },
              // sem isso o iOS mostra "(private)" ao lado da seta
              headerBackButtonDisplayMode: 'minimal',
            }}
          />
          <Stack.Screen
            name="regras-alerta"
            options={{
              title: 'Regras e avisos',
              headerShown: true,
              contentStyle: { paddingTop: 0 },
              headerBackButtonDisplayMode: 'minimal',
            }}
          />
        </Stack.Protected>
        <Stack.Protected guard={!isAuthed}>
          <Stack.Screen name="(public)" />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  )
}

const RootLayout = () => (
  // o EspacoTeclado das telas com formulário depende do KeyboardProvider
  <KeyboardProvider>
    <QueryProvider>
      <RootLayoutNav />
    </QueryProvider>
  </KeyboardProvider>
)

export default RootLayout
