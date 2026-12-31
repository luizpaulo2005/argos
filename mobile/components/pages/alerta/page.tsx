import { Button, List, ListItem, Text } from '@expo/ui'

import { UniversalHost } from '@/components/universal-host'

import {
  abrirAlerta,
  abrirRegras,
  descreverAlerta,
  filtros,
  situacaoAlerta,
  useListaAlerta,
} from './use-lista-alerta'

const AlertaScreen = () => {
  const { data, isLoading, refresh, filtro, setFiltro, mensagemVazio } =
    useListaAlerta()

  return (
    <UniversalHost style={{ flex: 1 }}>
      <List onRefresh={refresh}>
        {filtros.map(({ valor, titulo }) => (
          <Button
            key={valor}
            label={titulo}
            variant={valor === filtro ? 'filled' : 'outlined'}
            onPress={() => setFiltro(valor)}
          />
        ))}
        <ListItem onPress={abrirRegras}>Regras e avisos</ListItem>
        {isLoading && <Text style={{ padding: 16 }}>Carregando…</Text>}
        {!isLoading && data.length === 0 && (
          <Text style={{ padding: 16 }}>{mensagemVazio}</Text>
        )}
        {data.map((alerta) => (
          <ListItem
            key={alerta.id}
            onPress={() => abrirAlerta(alerta)}
            supportingText={`${descreverAlerta(alerta)} · ${situacaoAlerta(alerta)}`}
          >
            {alerta.dispositivoNome}
          </ListItem>
        ))}
      </List>
    </UniversalHost>
  )
}

export default AlertaScreen
