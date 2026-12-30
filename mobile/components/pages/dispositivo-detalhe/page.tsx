import { List, ListItem, Text } from '@expo/ui'

import { UniversalHost } from '@/components/universal-host'

import {
  descreverHardware,
  resumir,
  useDispositivoDetalhe,
} from './use-dispositivo-detalhe'

const DispositivoDetalheScreen = () => {
  const { dispositivo, isLoading, mensagemErro, refresh } =
    useDispositivoDetalhe()

  return (
    <UniversalHost style={{ flex: 1 }}>
      <List onRefresh={refresh}>
        {!dispositivo && (
          <Text style={{ padding: 16 }}>
            {isLoading ? 'Carregando…' : mensagemErro}
          </Text>
        )}
        {dispositivo &&
          [
            ...resumir(dispositivo),
            ...descreverHardware(dispositivo).flatMap(({ linhas }) => linhas),
          ].map(({ label, value }, i) => (
            <ListItem key={`${label}-${i}`} supportingText={value}>
              {label}
            </ListItem>
          ))}
      </List>
    </UniversalHost>
  )
}

export default DispositivoDetalheScreen
