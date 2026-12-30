import { Text, TopAppBar, useMaterialColors } from '@expo/ui/jetpack-compose'

// top app bar das abas: o @expo/ui só tem a barra pequena, então o destaque
// vem do título (maior, negrito e na cor primária)
const BarraTitulo = ({ titulo }: { titulo: string }) => {
  const colors = useMaterialColors()

  return (
    // o layout raiz já desconta a status bar
    <TopAppBar windowInsets={{}}>
      <TopAppBar.Title>
        <Text
          style={{ typography: 'headlineSmall', fontWeight: '700' }}
          color={colors.primary}
          maxLines={1}
        >
          {titulo}
        </Text>
      </TopAppBar.Title>
    </TopAppBar>
  )
}

export { BarraTitulo }
