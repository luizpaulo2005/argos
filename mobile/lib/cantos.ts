import { Shape } from '@expo/ui/jetpack-compose'

// Shape.RoundedCorner com o mesmo raio nos 4 cantos; `base` muda os de baixo
const cantos = (raio: number, base = raio) =>
  Shape.RoundedCorner({
    cornerRadii: {
      topStart: raio,
      topEnd: raio,
      bottomStart: base,
      bottomEnd: base,
    },
  })

export { cantos }
