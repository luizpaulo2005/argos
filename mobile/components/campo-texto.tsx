import Erro from '@expo/material-symbols/error.xml'
import { Icon, TextField, useMaterialColors } from '@expo/ui/jetpack-compose'
import type { ComponentProps, ReactNode } from 'react'

import { cantos } from '@/lib/cantos'

type CampoTextoProps = ComponentProps<typeof TextField> & {
  icone?: ComponentProps<typeof Icon>['source']
  // ícone/botão à direita; sem ele, o campo com erro mostra o ícone de erro
  acao?: ReactNode
}

// text field do M3 Expressive (TextFieldDefaults.roundedShape + tonalColors()
// no Compose), que o @expo/ui não expõe pronto: preenchido, cantos
// arredondados e sem a linha de baixo
const CampoTexto = ({
  icone,
  acao,
  isError,
  children,
  ...props
}: CampoTextoProps) => {
  const colors = useMaterialColors()
  const direita = acao ?? (isError ? <Icon source={Erro} /> : undefined)

  return (
    <TextField
      isError={isError}
      shape={cantos(12)}
      colors={{
        unfocusedContainerColor: colors.surfaceContainerHighest,
        focusedContainerColor: colors.surfaceContainerHighest,
        errorContainerColor: colors.errorContainer,
        unfocusedIndicatorColor: 'transparent',
        focusedIndicatorColor: 'transparent',
        errorIndicatorColor: 'transparent',
        disabledIndicatorColor: 'transparent',
      }}
      {...props}
    >
      {icone && (
        <TextField.LeadingIcon>
          <Icon source={icone} />
        </TextField.LeadingIcon>
      )}
      {direita && <TextField.TrailingIcon>{direita}</TextField.TrailingIcon>}
      {children}
    </TextField>
  )
}

export { CampoTexto }
