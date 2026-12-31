import {
  Column,
  Surface,
  Text,
  useMaterialColors,
} from '@expo/ui/jetpack-compose'
import { fillMaxWidth, paddingAll } from '@expo/ui/jetpack-compose/modifiers'

import { cantos } from '@/lib/cantos'

// card de seção do Android (Material 3)
// card preenchido sem sombra, como os grupos dos apps do Google; o tom fica
// abaixo do surfaceContainerHighest dos campos de texto, que seguem visíveis
// Surface em vez de Card: o Card do @expo/ui não aceita os cantos grandes do
// M3 Expressive
const SectionCard = ({
  title,
  children,
}: {
  title?: string
  children: React.ReactNode
}) => {
  const colors = useMaterialColors()

  return (
    <Surface
      modifiers={[fillMaxWidth()]}
      color={colors.surfaceContainer}
      shape={cantos(28)}
    >
      <Column
        modifiers={[fillMaxWidth(), paddingAll(20)]}
        verticalArrangement={{ spacedBy: 14 }}
      >
        {title && (
          <Text
            style={{ typography: 'titleMedium', fontWeight: '700' }}
            color={colors.primary}
          >
            {title}
          </Text>
        )}
        {children}
      </Column>
    </Surface>
  )
}

export { SectionCard }
