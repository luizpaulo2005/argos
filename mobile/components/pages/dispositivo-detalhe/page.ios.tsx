import {
  ContentUnavailableView,
  Form,
  HStack,
  List,
  Picker,
  ProgressView,
  RNHostView,
  Section,
  Spacer,
  Text,
  VStack,
} from '@expo/ui/swift-ui'
import {
  font,
  foregroundStyle,
  monospacedDigit,
  pickerStyle,
  refreshable,
  tag,
  textSelection,
} from '@expo/ui/swift-ui/modifiers'
import { Stack } from 'expo-router'

import { GraficoMetrica } from '@/components/grafico-metrica'
import { SwiftUIHost } from '@/components/swift-ui-host'
import type { Periodo } from '@/hooks/use-dispositivos'

import { Comandos } from './comandos.ios'
import {
  descreverBateria,
  descreverHardware,
  type Linha,
  medirDiscos,
  medirTemperaturas,
  type Medidor,
  periodos,
  resumir,
  useDispositivoDetalhe,
} from './use-dispositivo-detalhe'

const secundario = foregroundStyle({
  type: 'hierarchical',
  style: 'secondary',
})

// valor embaixo do rótulo: modelos e nºs de série não cabem ao lado
const LinhaInfo = ({ label, value }: Linha) => (
  <VStack alignment="leading" spacing={2}>
    <Text modifiers={[font({ size: 13 }), secundario]}>{label}</Text>
    <Text modifiers={[textSelection(true)]}>{value}</Text>
  </VStack>
)

const LinhaMedidor = ({ nome, valor, progresso }: Medidor) => (
  <VStack alignment="leading" spacing={6}>
    <HStack>
      <Text>{nome}</Text>
      <Spacer />
      <Text modifiers={[font({ size: 15 }), secundario, monospacedDigit()]}>
        {valor}
      </Text>
    </HStack>
    <ProgressView value={progresso} />
  </VStack>
)

const DispositivoDetalheScreen = () => {
  const {
    dispositivo,
    isLoading,
    mensagemErro,
    refresh,
    periodo,
    setPeriodo,
    graficos,
    eixo,
  } = useDispositivoDetalhe()

  if (!dispositivo) {
    return (
      <SwiftUIHost style={{ flex: 1 }}>
        <List modifiers={[refreshable(refresh)]}>
          {isLoading ? (
            <ProgressView />
          ) : (
            <ContentUnavailableView
              title="Erro ao carregar"
              systemImage="exclamationmark.triangle"
              description={mensagemErro}
            />
          )}
        </List>
      </SwiftUIHost>
    )
  }

  const discos = medirDiscos(dispositivo)
  const temperaturas = medirTemperaturas(dispositivo)
  const bateria = descreverBateria(dispositivo)

  return (
    <>
      <Stack.Screen options={{ title: dispositivo.nome }} />
      <SwiftUIHost style={{ flex: 1 }}>
        <Form modifiers={[refreshable(refresh)]}>
          <Section title="Resumo">
            {resumir(dispositivo).map((linha) => (
              <LinhaInfo key={linha.label} {...linha} />
            ))}
          </Section>

          <Comandos dispositivo={dispositivo} />

          <Section title="Histórico">
            <Picker
              label="Período"
              selection={periodo}
              onSelectionChange={(valor) => setPeriodo(valor as Periodo)}
              modifiers={[pickerStyle('segmented')]}
            >
              {periodos.map((item) => (
                <Text key={item} modifiers={[tag(item)]}>
                  {item}
                </Text>
              ))}
            </Picker>
            {graficos.map((grafico) => (
              <RNHostView
                key={grafico.titulo}
                matchContents={{ vertical: true }}
              >
                <GraficoMetrica {...grafico} {...eixo} />
              </RNHostView>
            ))}
          </Section>

          <Section title="Discos">
            {discos.length === 0 && (
              <Text modifiers={[secundario]}>
                Nenhum disco informado pelo agente.
              </Text>
            )}
            {discos.map((disco) => (
              <LinhaMedidor key={disco.nome} {...disco} />
            ))}
          </Section>

          <Section title="Temperaturas">
            {temperaturas.length === 0 && (
              <Text modifiers={[secundario]}>Nenhum sensor informado.</Text>
            )}
            {temperaturas.map((sensor, i) => (
              <LinhaMedidor key={`${sensor.nome}-${i}`} {...sensor} />
            ))}
          </Section>

          {bateria && (
            <Section title="Bateria">
              <LinhaMedidor {...bateria.medidor} />
              {bateria.linhas.map((linha) => (
                <LinhaInfo key={linha.label} {...linha} />
              ))}
            </Section>
          )}

          {descreverHardware(dispositivo).map(({ titulo, linhas }) => (
            <Section key={titulo} title={titulo}>
              {linhas.map((linha, i) => (
                <LinhaInfo key={`${linha.label}-${i}`} {...linha} />
              ))}
            </Section>
          ))}
        </Form>
      </SwiftUIHost>
    </>
  )
}

export default DispositivoDetalheScreen
