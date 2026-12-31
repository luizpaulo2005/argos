import {
  Button,
  ContentUnavailableView,
  HStack,
  Image,
  List,
  ProgressView,
  Section,
  Spacer,
  Text,
  TextField,
  VStack,
} from '@expo/ui/swift-ui'
import {
  accessibilityHidden,
  accessibilityLabel,
  autocorrectionDisabled,
  buttonStyle,
  contentShape,
  font,
  foregroundStyle,
  monospacedDigit,
  padding,
  refreshable,
  shapes,
  submitLabel,
} from '@expo/ui/swift-ui/modifiers'

import { SwiftUIHost } from '@/components/swift-ui-host'
import type { Dispositivo } from '@/hooks/use-dispositivos'

import {
  abrirDispositivo,
  descreverDispositivo,
  situacaoDispositivo,
  useListaDispositivo,
} from './use-lista-dispositivo'

const secundario = foregroundStyle({
  type: 'hierarchical',
  style: 'secondary',
})

const DispositivoRow = ({ dispositivo }: { dispositivo: Dispositivo }) => (
  <Button
    onPress={() => abrirDispositivo(dispositivo)}
    modifiers={[buttonStyle('plain')]}
  >
    <HStack
      spacing={12}
      modifiers={[padding({ vertical: 4 }), contentShape(shapes.rectangle())]}
    >
      <Image
        systemName={dispositivo.online ? 'checkmark.circle.fill' : 'wifi.slash'}
        size={20}
        color={dispositivo.online ? 'green' : 'gray'}
        modifiers={[
          accessibilityLabel(dispositivo.online ? 'Online' : 'Offline'),
        ]}
      />
      <VStack alignment="leading">
        <Text modifiers={[font({ weight: 'semibold' })]}>
          {dispositivo.nome}
        </Text>
        <Text modifiers={[font({ size: 13 }), secundario]}>
          {descreverDispositivo(dispositivo)}
        </Text>
      </VStack>
      <Spacer />
      <Text modifiers={[font({ size: 15 }), secundario, monospacedDigit()]}>
        {situacaoDispositivo(dispositivo)}
      </Text>
      <Image
        systemName="chevron.right"
        size={13}
        color="gray"
        modifiers={[accessibilityHidden(true)]}
      />
    </HStack>
  </Button>
)

const DispositivoScreen = () => {
  const { data, error, isLoading, refresh, setBusca, mensagemVazio } =
    useListaDispositivo()

  // busca fica fora do carregando: não pode desmontar o campo (perderia o
  // texto digitado)
  return (
    <SwiftUIHost style={{ flex: 1 }}>
      <List modifiers={[refreshable(refresh)]}>
        <Section>
          <TextField
            placeholder="Buscar por nome, IP ou sistema"
            onTextChange={setBusca}
            modifiers={[submitLabel('search'), autocorrectionDisabled()]}
          />
        </Section>

        <Section title="Dispositivos">
          {isLoading ? (
            <ProgressView />
          ) : data.length === 0 ? (
            <ContentUnavailableView
              title={error ? 'Erro ao carregar' : 'Nenhum dispositivo'}
              systemImage={
                error ? 'exclamationmark.triangle' : 'desktopcomputer'
              }
              description={mensagemVazio}
            />
          ) : (
            data.map((dispositivo) => (
              <DispositivoRow key={dispositivo.id} dispositivo={dispositivo} />
            ))
          )}
        </Section>
      </List>
    </SwiftUIHost>
  )
}

export default DispositivoScreen
