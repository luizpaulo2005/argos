import { Shape } from '@expo/ui/jetpack-compose'

// Shape.RoundedCorner com o mesmo raio nos 4 cantos
const cantos = (raio: number) =>
  Shape.RoundedCorner({
    cornerRadii: {
      topStart: raio,
      topEnd: raio,
      bottomStart: raio,
      bottomEnd: raio,
    },
  })

export { cantos }
