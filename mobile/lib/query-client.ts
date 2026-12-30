import { focusManager, QueryClient } from '@tanstack/react-query'
import { AppState } from 'react-native'

// app em segundo plano não consulta; ao voltar, atualiza
focusManager.setEventListener((setFocused) => {
  const inscricao = AppState.addEventListener('change', (estado) =>
    setFocused(estado === 'active'),
  )
  return () => inscricao.remove()
})

const queryClient = new QueryClient()

export { queryClient }
