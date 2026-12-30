import { Alert, Button, Section, Text } from '@expo/ui/swift-ui'
import {
  disabled,
  font,
  foregroundStyle,
} from '@expo/ui/swift-ui/modifiers'
import type { ComponentProps } from 'react'

import type { DetalheDispositivo } from '@/hooks/use-dispositivos'

import { type TipoComando, useComandos } from './use-comandos'

const icones: Record<
  TipoComando,
  ComponentProps<typeof Button>['systemImage']
> = {
  atualizar: 'arrow.triangle.2.circlepath',
  'reiniciar-agente': 'arrow.counterclockwise',
  reiniciar: 'arrow.clockwise',
  desligar: 'power',
}

const Comandos = ({ dispositivo }: { dispositivo: DetalheDispositivo }) => {
  const {
    ehAdmin,
    comandos,
    desabilitado,
    aviso,
    confirmando,
    textoConfirmacao,
    pedir,
    cancelar,
    confirmar,
  } = useComandos(dispositivo)

  if (!ehAdmin) return null

  return (
    <Section title="Comandos">
      {comandos.map((comando) => {
        const botao = (
          <Button
            key={comando.tipo}
            label={comando.rotulo}
            systemImage={icones[comando.tipo]}
            role={comando.confirmacao ? 'destructive' : undefined}
            onPress={() => pedir(comando)}
            modifiers={[disabled(desabilitado)]}
          />
        )
        if (!comando.confirmacao) return botao

        return (
          <Alert
            key={comando.tipo}
            title={comando.confirmacao}
            isPresented={confirmando?.tipo === comando.tipo}
            onIsPresentedChange={(aberto) => !aberto && cancelar()}
          >
            <Alert.Trigger>{botao}</Alert.Trigger>
            <Alert.Message>
              <Text>{textoConfirmacao}</Text>
            </Alert.Message>
            <Alert.Actions>
              <Button label="Cancelar" role="cancel" onPress={cancelar} />
              <Button
                label={comando.rotulo}
                role="destructive"
                onPress={() => confirmar(comando)}
              />
            </Alert.Actions>
          </Alert>
        )
      })}
      {aviso && (
        <Text
          modifiers={[
            font({ size: 13 }),
            foregroundStyle({ type: 'hierarchical', style: 'secondary' }),
          ]}
        >
          {aviso}
        </Text>
      )}
    </Section>
  )
}

export { Comandos }
