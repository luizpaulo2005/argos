import { List, ListItem, Text, TextInput } from '@expo/ui'

import { UniversalHost } from '@/components/universal-host'

import {
  abrirDispositivo,
  descreverDispositivo,
  situacaoDispositivo,
  useListaDispositivo,
} from './use-lista-dispositivo'

const DispositivoScreen = () => {
  const { data, isLoading, refresh, setBusca, mensagemVazio } =
    useListaDispositivo()

  return (
    <UniversalHost style={{ flex: 1 }}>
      <List onRefresh={refresh}>
        <TextInput
          onChangeText={setBusca}
          placeholder="Buscar por nome, IP ou sistema"
        />
        {isLoading && <Text style={{ padding: 16 }}>Carregando…</Text>}
        {!isLoading && data.length === 0 && (
          <Text style={{ padding: 16 }}>{mensagemVazio}</Text>
        )}
        {data.map((dispositivo) => (
          <ListItem
            key={dispositivo.id}
            onPress={() => abrirDispositivo(dispositivo)}
            supportingText={`${descreverDispositivo(dispositivo)} · ${situacaoDispositivo(dispositivo)}`}
          >
            {dispositivo.nome}
          </ListItem>
        ))}
      </List>
    </UniversalHost>
  )
}

export default DispositivoScreen
