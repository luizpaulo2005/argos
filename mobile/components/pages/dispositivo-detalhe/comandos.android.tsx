import Desligar from '@expo/material-symbols/power_settings_new.xml'
import Atualizar from '@expo/material-symbols/refresh.xml'
import Reiniciar from '@expo/material-symbols/restart_alt.xml'
import {
  AlertDialog,
  FilledTonalButton,
  Icon,
  Row,
  Text,
  TextButton,
  useMaterialColors,
} from '@expo/ui/jetpack-compose'
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers'
import type { ComponentProps } from 'react'

import { SectionCard } from '@/components/section-card'
import type { DetalheDispositivo } from '@/hooks/use-dispositivos'

import { type TipoComando, useComandos } from './use-comandos'

const icones: Record<TipoComando, ComponentProps<typeof Icon>['source']> = {
  atualizar: Atualizar,
  'reiniciar-agente': Reiniciar,
  reiniciar: Reiniciar,
  desligar: Desligar,
}

const Comandos = ({ dispositivo }: { dispositivo: DetalheDispositivo }) => {
  const colors = useMaterialColors()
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
    <SectionCard title="Comandos">
      {comandos.map((comando) => (
        <FilledTonalButton
          key={comando.tipo}
          enabled={!desabilitado}
          onClick={() => pedir(comando)}
          modifiers={[fillMaxWidth()]}
          colors={
            comando.confirmacao
              ? {
                  containerColor: colors.errorContainer,
                  contentColor: colors.onErrorContainer,
                }
              : undefined
          }
        >
          <Row
            horizontalArrangement={{ spacedBy: 8 }}
            verticalAlignment="center"
          >
            <Icon source={icones[comando.tipo]} size={18} />
            <Text>{comando.rotulo}</Text>
          </Row>
        </FilledTonalButton>
      ))}
      {aviso && (
        <Text
          style={{ typography: 'bodyMedium' }}
          color={colors.onSurfaceVariant}
        >
          {aviso}
        </Text>
      )}
      {confirmando && (
        <AlertDialog onDismissRequest={cancelar}>
          <AlertDialog.Title>
            <Text style={{ typography: 'headlineSmall' }}>
              {confirmando.confirmacao}
            </Text>
          </AlertDialog.Title>
          <AlertDialog.Text>
            <Text>{textoConfirmacao}</Text>
          </AlertDialog.Text>
          <AlertDialog.ConfirmButton>
            <TextButton onClick={() => confirmar(confirmando)}>
              <Text color={colors.error}>{confirmando.rotulo}</Text>
            </TextButton>
          </AlertDialog.ConfirmButton>
          <AlertDialog.DismissButton>
            <TextButton onClick={cancelar}>
              <Text>Cancelar</Text>
            </TextButton>
          </AlertDialog.DismissButton>
        </AlertDialog>
      )}
    </SectionCard>
  )
}

export { Comandos }
