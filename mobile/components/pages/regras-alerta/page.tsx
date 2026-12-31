import { List, ListItem, Text } from '@expo/ui'

import { UniversalHost } from '@/components/universal-host'

import { useRegras } from './use-regras'

// só leitura: as telas de verdade são page.ios e page.android
const RegrasAlertaScreen = () => {
  const { regras, avisos, isLoading, erro, refresh } = useRegras()

  return (
    <UniversalHost style={{ flex: 1 }}>
      <List onRefresh={refresh}>
        {(isLoading || erro) && (
          <Text style={{ padding: 16 }}>{erro ?? 'Carregando…'}</Text>
        )}
        {[...regras, ...avisos].map(({ tipo, ativo }) => (
          <ListItem key={tipo} supportingText={ativo ? 'Ativo' : 'Desligado'}>
            {tipo}
          </ListItem>
        ))}
      </List>
    </UniversalHost>
  )
}

export default RegrasAlertaScreen
