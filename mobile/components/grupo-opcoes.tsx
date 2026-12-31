import {
  Column,
  Icon,
  Row,
  Surface,
  Text,
  useMaterialColors,
} from '@expo/ui/jetpack-compose'
import {
  fillMaxWidth,
  padding,
  selectableGroup,
  weight,
} from '@expo/ui/jetpack-compose/modifiers'
import type { ComponentProps } from 'react'

import { cantos } from '@/lib/cantos'

type GrupoOpcoesProps<T extends string> = {
  opcoes: readonly {
    valor: T
    titulo: string
    icone?: ComponentProps<typeof Icon>['source']
  }[]
  selecionado: T
  onChange: (valor: T) => void
}

// grupo de botões do M3 Expressive, que substitui o segmented button: a opção
// escolhida ganha cor e cantos maiores. Surface em vez de ToggleButton: a
// margem interna fixa dele (24dp) corta o texto com 5 opções
const GrupoOpcoes = <T extends string>({
  opcoes,
  selecionado,
  onChange,
}: GrupoOpcoesProps<T>) => {
  const colors = useMaterialColors()

  return (
    <Row
      horizontalArrangement={{ spacedBy: 4 }}
      modifiers={[fillMaxWidth(), selectableGroup()]}
    >
      {opcoes.map(({ valor, titulo, icone }) => {
        const ativo = valor === selecionado
        const cor = ativo ? colors.onPrimary : colors.onSurfaceVariant

        return (
          <Surface
            key={valor}
            selected={ativo}
            onClick={() => onChange(valor)}
            color={ativo ? colors.primary : colors.surfaceContainerHigh}
            shape={cantos(ativo ? 24 : 12)}
            modifiers={[weight(1)]}
          >
            <Column
              horizontalAlignment="center"
              verticalArrangement={{ spacedBy: 8 }}
              modifiers={[
                fillMaxWidth(),
                icone ? padding(4, 20, 4, 20) : padding(4, 14, 4, 14),
              ]}
            >
              {icone && <Icon source={icone} tint={cor} size={28} />}
              <Text
                color={cor}
                style={{ typography: 'labelLarge' }}
                maxLines={1}
              >
                {titulo}
              </Text>
            </Column>
          </Surface>
        )
      })}
    </Row>
  )
}

export { GrupoOpcoes }
