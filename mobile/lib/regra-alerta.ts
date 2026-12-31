import { z } from 'zod'

// texto do campo -> número; aceita vírgula decimal
const numero = z
  .string()
  .trim()
  .min(1, { error: 'Informe um número' })
  .transform((texto) => Number(texto.replace(',', '.')))

// mesmos limites da api (atualizar-regra-alerta.go)
const criarRegraSchema = (tipo: string) => {
  const maximo = tipo === 'temperatura' ? 150 : 100
  const minimoMinutos = tipo === 'offline' ? 1 : 0

  return z.object({
    limite: numero.pipe(
      z
        .number({ error: 'Informe um número' })
        .min(0, { error: 'Mínimo 0' })
        .max(maximo, { error: `Máximo ${maximo}` }),
    ),
    minutos: numero.pipe(
      z
        .number({ error: 'Informe um número' })
        .int({ error: 'Use minutos inteiros' })
        .min(minimoMinutos, { error: `Mínimo ${minimoMinutos}` })
        .max(1440, { error: 'Máximo 1440 (24h)' }),
    ),
    ativo: z.boolean(),
  })
}

type RegraFormInput = z.input<ReturnType<typeof criarRegraSchema>>
type RegraFormData = z.output<ReturnType<typeof criarRegraSchema>>

export { criarRegraSchema, type RegraFormData, type RegraFormInput }
