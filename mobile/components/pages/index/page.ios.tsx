import {
  Form,
  HStack,
  Label,
  LabeledContent,
  ProgressView,
  Section,
  Spacer,
  Text,
  VStack,
} from '@expo/ui/swift-ui'
import {
  font,
  foregroundStyle,
  monospacedDigit,
  refreshable,
} from '@expo/ui/swift-ui/modifiers'

import { authClient } from '@/auth'
import { SwiftUIHost } from '@/components/swift-ui-host'
import { useRefresh } from '@/hooks/use-refresh'
import { formatarPorcentagem, formatarTempoRelativo } from '@/lib/formatar'

import { useHome } from './use-home'

const secundario = foregroundStyle({
  type: 'hierarchical',
  style: 'secondary',
})

const HomeScreen = () => {
  const { data } = authClient.useSession()
  const { resumo, offline, maiorCpu, carregou, error, isLoading, refetch } =
    useHome()
  const { refresh } = useRefresh(refetch)

  return (
    <SwiftUIHost style={{ flex: 1 }}>
      <Form modifiers={[refreshable(refresh)]}>
        <Section>
          <Text modifiers={[font({ size: 20, weight: 'semibold' })]}>
            {`Bem-vindo, ${data?.user.name || 'usuário'}`}
          </Text>
          {isLoading && <ProgressView />}
          {error && (
            <Text modifiers={[foregroundStyle('red')]}>{error.message}</Text>
          )}
        </Section>

        <Section title="Resumo">
          <LabeledContent
            label={<Label title="Dispositivos" systemImage="desktopcomputer" />}
          >
            <Text>{String(resumo.total ?? '—')}</Text>
          </LabeledContent>
          <LabeledContent label={<Label title="Online" systemImage="wifi" />}>
            <Text>{String(resumo.online ?? '—')}</Text>
          </LabeledContent>
          <LabeledContent
            label={<Label title="Offline" systemImage="wifi.slash" />}
          >
            <Text>{String(resumo.offline ?? '—')}</Text>
          </LabeledContent>
          <LabeledContent
            label={<Label title="Alertas ativos" systemImage="bell" />}
          >
            <Text>{String(resumo.alertasAtivos ?? '—')}</Text>
          </LabeledContent>
        </Section>

        {carregou && (
          <>
            <Section title="Maior uso de CPU">
              {maiorCpu.length === 0 && (
                <Text modifiers={[secundario]}>Nenhum dispositivo online.</Text>
              )}
              {maiorCpu.map((dispositivo) => (
                <VStack key={dispositivo.id} alignment="leading" spacing={8}>
                  <HStack>
                    <Text>{dispositivo.nome}</Text>
                    <Spacer />
                    <Text modifiers={[secundario, monospacedDigit()]}>
                      {formatarPorcentagem(dispositivo.cpuUso)}
                    </Text>
                  </HStack>
                  <ProgressView value={dispositivo.cpuUso / 100} />
                </VStack>
              ))}
            </Section>

            <Section title="Offline">
              {offline.length === 0 && (
                <Text modifiers={[secundario]}>
                  Todos os dispositivos estão online.
                </Text>
              )}
              {offline.map((dispositivo) => (
                <LabeledContent key={dispositivo.id} label={dispositivo.nome}>
                  <Text>
                    {formatarTempoRelativo(dispositivo.ultimoContato)}
                  </Text>
                </LabeledContent>
              ))}
            </Section>
          </>
        )}
      </Form>
    </SwiftUIHost>
  )
}

export default HomeScreen
