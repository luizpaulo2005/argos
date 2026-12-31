import {
  Button,
  ContentUnavailableView,
  HStack,
  Image,
  List,
  Picker,
  ProgressView,
  Section,
  Spacer,
  Text,
  VStack,
} from '@expo/ui/swift-ui'
import {
  accessibilityHidden,
  accessibilityLabel,
  buttonStyle,
  contentShape,
  font,
  foregroundStyle,
  padding,
  pickerStyle,
  refreshable,
  shapes,
  tag,
} from '@expo/ui/swift-ui/modifiers'

import { SwiftUIHost } from '@/components/swift-ui-host'
import type { Alerta } from '@/hooks/use-alertas'

import {
  abrirAlerta,
  abrirRegras,
  descreverAlerta,
  type Filtro,
  filtros,
  situacaoAlerta,
  useListaAlerta,
} from './use-lista-alerta'

const secundario = foregroundStyle({
  type: 'hierarchical',
  style: 'secondary',
})

const AlertaRow = ({ alerta }: { alerta: Alerta }) => (
  <Button
    onPress={() => abrirAlerta(alerta)}
    modifiers={[buttonStyle('plain')]}
  >
    <HStack
      spacing={12}
      modifiers={[padding({ vertical: 4 }), contentShape(shapes.rectangle())]}
    >
      <Image
        systemName={
          alerta.resolvidoEm
            ? 'checkmark.circle.fill'
            : 'exclamationmark.triangle.fill'
        }
        size={20}
        color={alerta.resolvidoEm ? 'green' : 'red'}
        modifiers={[
          accessibilityLabel(alerta.resolvidoEm ? 'Resolvido' : 'Ativo'),
        ]}
      />
      <VStack alignment="leading" spacing={2}>
        <Text modifiers={[font({ weight: 'semibold' })]}>
          {alerta.dispositivoNome}
        </Text>
        <Text modifiers={[font({ size: 15 })]}>{descreverAlerta(alerta)}</Text>
        <Text modifiers={[font({ size: 13 }), secundario]}>
          {situacaoAlerta(alerta)}
        </Text>
      </VStack>
      <Spacer />
      <Image
        systemName="chevron.right"
        size={13}
        color="gray"
        modifiers={[accessibilityHidden(true)]}
      />
    </HStack>
  </Button>
)

const AlertaScreen = () => {
  const { data, error, isLoading, refresh, filtro, setFiltro, mensagemVazio } =
    useListaAlerta()

  return (
    <SwiftUIHost style={{ flex: 1 }}>
      <List modifiers={[refreshable(refresh)]}>
        <Section>
          <Picker
            label="Filtro"
            selection={filtro}
            onSelectionChange={(valor) => setFiltro(valor as Filtro)}
            modifiers={[pickerStyle('segmented')]}
          >
            {filtros.map(({ valor, titulo }) => (
              <Text key={valor} modifiers={[tag(valor)]}>
                {titulo}
              </Text>
            ))}
          </Picker>
          <Button
            label="Regras e avisos"
            systemImage="slider.horizontal.3"
            onPress={abrirRegras}
          />
        </Section>

        <Section title="Alertas">
          {isLoading ? (
            <ProgressView />
          ) : data.length === 0 ? (
            <ContentUnavailableView
              title={error ? 'Erro ao carregar' : 'Nenhum alerta'}
              systemImage={
                error ? 'exclamationmark.triangle' : 'checkmark.circle'
              }
              description={mensagemVazio}
            />
          ) : (
            data.map((alerta) => <AlertaRow key={alerta.id} alerta={alerta} />)
          )}
        </Section>
      </List>
    </SwiftUIHost>
  )
}

export default AlertaScreen
