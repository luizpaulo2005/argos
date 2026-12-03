import { z } from 'zod'

const envSchema = z.object({
  NEXT_PUBLIC_ALLOW_REGISTRATION: z.boolean().default(false),
  NEXT_PUBLIC_API_URL: z.url(),
  // Origens extras do front-end (ex: rede local e VPN), separadas por vírgula
  NEXT_PUBLIC_ALLOWED_ORIGINS: z
    .string()
    .default('')
    .transform((value) => value.split(',').filter(Boolean))
    .pipe(z.array(z.url())),
})

const rawEnv = {
  NEXT_PUBLIC_ALLOW_REGISTRATION:
    process.env.NEXT_PUBLIC_ALLOW_REGISTRATION === 'true',
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  NEXT_PUBLIC_ALLOWED_ORIGINS: process.env.NEXT_PUBLIC_ALLOWED_ORIGINS,
}

const env =
  process.env.NEXT_PHASE === 'phase-production-build'
    ? ({ ...rawEnv, NEXT_PUBLIC_ALLOWED_ORIGINS: [] } as unknown as z.infer<
        typeof envSchema
      >)
    : envSchema.parse(rawEnv)

export { env }
