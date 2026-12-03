import { z } from 'zod'

const envServerSchema = z.object({
  ALLOW_REGISTRATION: z.boolean().default(false),
  BETTER_AUTH_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().nonempty(),
  DATABASE_URL: z.url(),
})

const rawEnv = {
  ALLOW_REGISTRATION: process.env.ALLOW_REGISTRATION === 'true',
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
  DATABASE_URL: process.env.DATABASE_URL,
}

const envServer =
  process.env.NEXT_PHASE === 'phase-production-build'
    ? (rawEnv as unknown as z.infer<typeof envServerSchema>)
    : envServerSchema.parse(rawEnv)

export { envServer }
