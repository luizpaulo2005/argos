import { List, ListItem, Text } from '@expo/ui'

import { UniversalHost } from '@/components/universal-host'
import { useRefresh } from '@/hooks/use-refresh'
import { formatarPorcentagem, formatarTempoRelativo } from '@/lib/formatar'

import { useHome } from './use-home'

const HomeScreen = () => {
  const { resumo, offline, maiorCpu, error, refetch } = useHome()
  const { refresh } = useRefresh(refetch)

  return (
    <UniversalHost style={{ flex: 1 }}>
      <List onRefresh={refresh}>
        {error && <Text>{error.message}</Text>}
        <ListItem>{`Dispositivos: ${resumo.total ?? '—'}`}</ListItem>
        <ListItem>{`Online: ${resumo.online ?? '—'}`}</ListItem>
        <ListItem>{`Offline: ${resumo.offline ?? '—'}`}</ListItem>
        <ListItem>{`Alertas ativos: ${resumo.alertasAtivos ?? '—'}`}</ListItem>
        {maiorCpu.map((dispositivo) => (
          <ListItem
            key={dispositivo.id}
            supportingText={`CPU ${formatarPorcentagem(dispositivo.cpuUso)}`}
          >
            {dispositivo.nome}
          </ListItem>
        ))}
        {offline.map((dispositivo) => (
          <ListItem
            key={dispositivo.id}
            supportingText={`Offline ${formatarTempoRelativo(dispositivo.ultimoContato)}`}
          >
            {dispositivo.nome}
          </ListItem>
        ))}
      </List>
    </UniversalHost>
  )
}

export default HomeScreen
