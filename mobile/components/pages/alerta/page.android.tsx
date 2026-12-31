import Resolvido from '@expo/material-symbols/check_circle.xml'
import Aviso from '@expo/material-symbols/warning.xml'
import {
  Box,
  Column,
  FilledTonalButton,
  Icon,
  LazyColumn,
  LoadingIndicator,
  PullToRefreshBox,
  Row,
  Surface,
  Text,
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

import { BarraTitulo } from '@/components/barra-titulo'
import { ComposeHost } from '@/components/compose-host'
import { GrupoOpcoes } from '@/components/grupo-opcoes'
import type { Alerta } from '@/hooks/use-alertas'
import { cantos } from '@/lib/cantos'

import {
  abrirAlerta,
  abrirRegras,
  descreverAlerta,
  filtros,
  situacaoAlerta,
  useListaAlerta,
} from './use-lista-alerta'

const AlertaItem = ({ alerta }: { alerta: Alerta }) => {
  const colors = useMaterialColors()
  const ativo = !alerta.resolvidoEm

  return (
    <Surface
      color={colors.surfaceContainer}
      shape={cantos(24)}
      modifiers={[fillMaxWidth(), clickable(() => abrirAlerta(alerta))]}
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
            clip(ativo ? Shapes.Material.Cookie9Sided : Shapes.Circle),
            background(
              ativo ? colors.errorContainer : colors.surfaceContainerHighest,
            ),
          ]}
        >
          <Icon
            source={ativo ? Aviso : Resolvido}
            tint={ativo ? colors.onErrorContainer : colors.onSurfaceVariant}
            contentDescription={ativo ? 'Ativo' : 'Resolvido'}
          />
        </Box>
        <Column modifiers={[weight(1)]}>
          <Text style={{ typography: 'titleMedium' }}>
            {alerta.dispositivoNome}
          </Text>
          <Text style={{ typography: 'bodyMedium' }}>
            {descreverAlerta(alerta)}
          </Text>
          <Text
            style={{ typography: 'bodySmall' }}
            color={colors.onSurfaceVariant}
          >
            {situacaoAlerta(alerta)}
          </Text>
        </Column>
      </Row>
    </Surface>
  )
}

const AlertaScreen = () => {
  const {
    data,
    isLoading,
    isRefreshing,
    refresh,
    filtro,
    setFiltro,
    mensagemVazio,
  } = useListaAlerta()

  return (
    <ComposeHost style={{ flex: 1 }}>
      <Column modifiers={[fillMaxSize()]}>
        <BarraTitulo titulo="Alertas" />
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
            <GrupoOpcoes
              opcoes={filtros}
              selecionado={filtro}
              onChange={setFiltro}
            />
            <FilledTonalButton
              onClick={abrirRegras}
              modifiers={[fillMaxWidth()]}
            >
              <Text>Regras e avisos</Text>
            </FilledTonalButton>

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
            {data.map((alerta) => (
              <AlertaItem key={alerta.id} alerta={alerta} />
            ))}
          </LazyColumn>
        </PullToRefreshBox>
      </Column>
    </ComposeHost>
  )
}

export default AlertaScreen
