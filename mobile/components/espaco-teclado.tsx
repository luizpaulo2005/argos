import type { ReactNode } from 'react'
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'

// encolhe a tela pela altura do teclado, acompanhando a animação dele. O Host
// do @expo/ui não desvia sozinho e o KeyboardAvoidingView errava pela altura
// do header. Só serve pra telas que vão até o fim da tela (a altura do
// teclado é medida a partir dele)
const EspacoTeclado = ({ children }: { children: ReactNode }) => {
  const { height } = useReanimatedKeyboardAnimation()
  const estilo = useAnimatedStyle(() => ({
    paddingBottom: Math.abs(height.value),
  }))

  return <Animated.View style={[{ flex: 1 }, estilo]}>{children}</Animated.View>
}

export { EspacoTeclado }
