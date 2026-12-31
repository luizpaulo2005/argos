import { Stack } from 'expo-router'

// sem isto o Expo Router abre a primeira rota pelo nome do arquivo: 2fa
// eslint-disable-next-line camelcase
const unstable_settings = { anchor: 'sign-in' }

const PublicLayout = () => {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="sign-in" />
      <Stack.Screen name="2fa" />
    </Stack>
  )
}

// eslint-disable-next-line camelcase
export { PublicLayout as default, unstable_settings }
