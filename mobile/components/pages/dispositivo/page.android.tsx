import Limpar from '@expo/material-symbols/cancel.xml'
import Computador from '@expo/material-symbols/computer.xml'
import Lupa from '@expo/material-symbols/search.xml'
import SemSinal from '@expo/material-symbols/wifi_off.xml'
import {
  Box,
  Column,
  Icon,
  IconButton,
  LazyColumn,
  LoadingIndicator,
  PullToRefreshBox,
  Row,
  Surface,
  Text,
  TextField,
  useMaterialColors,
} from '@expo/ui/jetpack-compose'
import {
  background,
  clickable,
  clip,
  fillMaxSize,
  fillMaxWidth,
  paddingAll,
  Shapes,
  size,
  weight,
} from '@expo/ui/jetpack-compose/modifiers'
import { useState } from 'react'

import { BarraTitulo } from '@/components/barra-titulo'
import { CampoTexto } from '@/components/campo-texto'
import { ComposeHost } from '@/components/compose-host'
import type { Dispositivo } from '@/hooks/use-dispositivos'
import { cantos } from '@/lib/cantos'

import {
  abrirDispositivo,
  descreverDispositivo,
  situacaoDispositivo,
  useListaDispositivo,
} from './use-lista-dispositivo'

const DispositivoItem = ({ dispositivo }: { dispositivo: Dispositivo }) => {
  const colors = useMaterialColors()
  const { online } = dispositivo

  return (
    <Surface
      color={colors.surfaceContainer}
      shape={cantos(24)}
      modifiers={[
        fillMaxWidth(),
        clickable(() => abrirDispositivo(dispositivo)),
      ]}
    >
      <Row
        modifiers={[fillMaxWidth(), paddingAll(16)]}
        horizontalArrangement={{ spacedBy: 16 }}
        verticalAlignment="center"
      >
        <Box
          contentAlignment="center"
          modifiers={[
            size(44, 44),
            clip(online ? Shapes.Material.Cookie9Sided : Shapes.Circle),
            background(
              online ? colors.primaryContainer : colors.surfaceContainerHighest,
            ),
          ]}
        >
          <Icon
            source={online ? Computador : SemSinal}
            tint={online ? colors.onPrimaryContainer : colors.onSurfaceVariant}
            contentDescription={online ? 'Online' : 'Offline'}
          />
        </Box>
        <Column modifiers={[weight(1)]}>
          <Text style={{ typography: 'titleMedium' }}>{dispositivo.nome}</Text>
          <Text
            style={{ typography: 'bodyMedium' }}
            color={colors.onSurfaceVariant}
          >
            {descreverDispositivo(dispositivo)}
          </Text>
        </Column>
        <Text
          style={{ typography: 'labelLarge' }}
          color={colors.onSurfaceVariant}
        >
          {situacaoDispositivo(dispositivo)}
        </Text>
      </Row>
    </Surface>
  )
}

const DispositivoScreen = () => {
  const {
    data,
    isLoading,
    isRefreshing,
    refresh,
    busca,
    setBusca,
    mensagemVazio,
  } = useListaDispositivo()
  // o TextField não limpa por prop: trocar a key remonta o campo vazio
  const [campoBusca, setCampoBusca] = useState(0)

  // busca fica fora do carregando: não pode desmontar o campo (perderia o
  // texto digitado)
  return (
    <ComposeHost style={{ flex: 1 }}>
      <Column modifiers={[fillMaxSize()]}>
        <BarraTitulo titulo="Dispositivos" />
        <PullToRefreshBox
          isRefreshing={isRefreshing}
          onRefresh={refresh}
          contentAlignment="topCenter"
          modifiers={[fillMaxWidth(), weight(1)]}
        >
          <LazyColumn
            modifiers={[fillMaxSize()]}
            verticalArrangement={{ spacedBy: 12 }}
            contentPadding={{ start: 16, top: 8, end: 16, bottom: 16 }}
          >
            {/* barra de busca do M3: pílula sem rótulo, só placeholder */}
            <CampoTexto
              key={campoBusca}
              shape={cantos(28)}
              onValueChange={setBusca}
              icone={Lupa}
              acao={
                busca ? (
                  <IconButton
                    onClick={() => {
                      setBusca('')
                      setCampoBusca((n) => n + 1)
                    }}
                  >
                    <Icon source={Limpar} contentDescription="Limpar busca" />
                  </IconButton>
                ) : undefined
              }
              singleLine
              modifiers={[fillMaxWidth()]}
            >
              <TextField.Placeholder>
                <Text>Buscar por nome, IP ou sistema</Text>
              </TextField.Placeholder>
            </CampoTexto>

            {isLoading && (
              <Box contentAlignment="center" modifiers={[fillMaxWidth()]}>
                <LoadingIndicator />
              </Box>
            )}
            {!isLoading && data.length === 0 && (
              <Box
                contentAlignment="center"
                modifiers={[fillMaxWidth(), paddingAll(16)]}
              >
                <Text>{mensagemVazio}</Text>
              </Box>
            )}
            {data.map((dispositivo) => (
              <DispositivoItem key={dispositivo.id} dispositivo={dispositivo} />
            ))}
          </LazyColumn>
        </PullToRefreshBox>
      </Column>
    </ComposeHost>
  )
}

export default DispositivoScreen
