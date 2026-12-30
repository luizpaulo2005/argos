import { Card, Column, Text, useMaterialColors } from '@expo/ui/jetpack-compose'
import { fillMaxWidth, paddingAll } from '@expo/ui/jetpack-compose/modifiers'

// card de seção do Android (Material 3)
// card preenchido sem sombra, como os grupos dos apps do Google; o tom fica
// abaixo do surfaceContainerHighest dos campos de texto, que seguem visíveis
const SectionCard = ({
  title,
  children,
}: {
  title?: string
  children: React.ReactNode
}) => {
  const colors = useMaterialColors()

  return (
    <Card
      modifiers={[fillMaxWidth()]}
      colors={{ containerColor: colors.surfaceContainer }}
    >
      <Column
        modifiers={[fillMaxWidth(), paddingAll(16)]}
        verticalArrangement={{ spacedBy: 14 }}
      >
        {title && (
          <Text style={{ typography: 'titleMedium' }} color={colors.primary}>
            {title}
          </Text>
        )}
        {children}
      </Column>
    </Card>
  )
}

export { SectionCard }
