import { z } from 'zod'

const envSchema = z.object({
  // o painel web é o servidor de login (Better Auth)
  EXPO_PUBLIC_BETTER_AUTH_URL: z.url(),
  EXPO_PUBLIC_API_URL: z.url(),
})

// o Expo só troca process.env.EXPO_PUBLIC_* escrito por extenso
const env = envSchema.parse({
  EXPO_PUBLIC_BETTER_AUTH_URL: process.env.EXPO_PUBLIC_BETTER_AUTH_URL,
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
})

export { env }
