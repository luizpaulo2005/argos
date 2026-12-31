import Automatico from '@expo/material-symbols/brightness_auto.xml'
import Escuro from '@expo/material-symbols/dark_mode.xml'
import Claro from '@expo/material-symbols/light_mode.xml'
import Sair from '@expo/material-symbols/logout.xml'
import {
  AlertDialog,
  Box,
  Button,
  Column,
  FilledTonalButton,
  Icon,
  LazyColumn,
  Row,
  Surface,
  Text,
  TextButton,
  useMaterialColors,
} from '@expo/ui/jetpack-compose'
import {
  background,
  clip,
  fillMaxSize,
  fillMaxWidth,
  height,
  padding,
  paddingAll,
  Shapes,
  size,
  weight,
} from '@expo/ui/jetpack-compose/modifiers'
import { type ComponentProps, useState } from 'react'

import { sair } from '@/auth'
import { BarraTitulo } from '@/components/barra-titulo'
import { ComposeHost } from '@/components/compose-host'
import { GrupoOpcoes } from '@/components/grupo-opcoes'
import { useThemePreference } from '@/hooks/use-theme-preference'
import { brand } from '@/lib/brand'
import { cantos } from '@/lib/cantos'
import { themeOptions, type ThemePreference } from '@/lib/theme-options'

import { useConta } from './use-conta'

const iconesTema: Record<
  ThemePreference,
  ComponentProps<typeof Icon>['source']
> = {
  light: Claro,
  dark: Escuro,
  unspecified: Automatico,
}

const SectionHeader = ({ title }: { title: string }) => {
  const colors = useMaterialColors()

  return (
    <Text
      color={colors.primary}
      style={{ typography: 'titleMedium', fontWeight: '700' }}
      modifiers={[padding(8, 12, 8, 0)]}
    >
      {title}
    </Text>
  )
}

const CardPerfil = ({ nome, email }: { nome: string; email: string }) => {
  const colors = useMaterialColors()

  return (
    <Surface
      color={colors.primaryContainer}
      shape={cantos(32)}
      modifiers={[fillMaxWidth()]}
    >
      <Row
        horizontalArrangement={{ spacedBy: 16 }}
        verticalAlignment="center"
        modifiers={[fillMaxWidth(), paddingAll(24)]}
      >
        <Box
          contentAlignment="center"
          modifiers={[
            size(72, 72),
            clip(Shapes.Material.Cookie9Sided),
            background(colors.primary),
          ]}
        >
          <Text
            color={colors.onPrimary}
            style={{ typography: 'headlineMedium', fontWeight: '700' }}
          >
            {nome.charAt(0).toUpperCase()}
          </Text>
        </Box>
        <Column modifiers={[weight(1)]}>
          <Text
            color={colors.onPrimaryContainer}
            style={{ typography: 'headlineSmall', fontWeight: '700' }}
          >
            {nome}
          </Text>
          <Text
            color={colors.onPrimaryContainer}
            style={{ typography: 'bodyMedium' }}
          >
            {email}
          </Text>
        </Column>
      </Row>
    </Surface>
  )
}

// lista segmentada: itens quase colados, com cantos grandes só nas pontas
const GrupoItens = ({ itens }: { itens: ReturnType<typeof useConta> }) => {
  const colors = useMaterialColors()

  return (
    <Column
      verticalArrangement={{ spacedBy: 2 }}
      modifiers={[fillMaxWidth()]}
    >
      {itens.map(({ label, value }, i) => (
        <Surface
          key={label}
          color={colors.surfaceContainer}
          shape={cantos(i === 0 ? 24 : 4, i === itens.length - 1 ? 24 : 4)}
          modifiers={[fillMaxWidth()]}
        >
          <Row
            horizontalArrangement={{ spacedBy: 16 }}
            verticalAlignment="center"
            modifiers={[fillMaxWidth(), paddingAll(20)]}
          >
            <Text style={{ typography: 'bodyLarge' }} modifiers={[weight(1)]}>
              {label}
            </Text>
            <Text
              style={{ typography: 'labelLarge' }}
              color={colors.onSurfaceVariant}
            >
              {value ?? '—'}
            </Text>
          </Row>
        </Surface>
      ))}
    </Column>
  )
}

const Settings = () => {
  const colors = useMaterialColors({ seedColor: brand })
  const [isLogoutDialogVisible, setIsLogoutDialogVisible] = useState(false)
  const [themePreference, setThemePreference] = useThemePreference()
  // nome e e-mail vão no destaque; o resto, na lista
  const [nome, email, ...detalhes] = useConta()

  return (
    <ComposeHost style={{ flex: 1 }}>
      <Column modifiers={[fillMaxSize()]}>
        <BarraTitulo titulo="Configurações" />
        <LazyColumn
          modifiers={[fillMaxWidth(), weight(1)]}
          verticalArrangement={{ spacedBy: 12 }}
          contentPadding={{ start: 16, top: 8, end: 16, bottom: 24 }}
        >
          <CardPerfil
            nome={nome.value || 'Usuário'}
            email={email.value ?? '—'}
          />

          <SectionHeader title="Conta" />
          <GrupoItens itens={detalhes} />

          <SectionHeader title="Tema" />
          <GrupoOpcoes
            opcoes={themeOptions.map(({ label, value }) => ({
              valor: value,
              titulo: label,
              icone: iconesTema[value],
            }))}
            selecionado={themePreference}
            onChange={setThemePreference}
          />

          <Column modifiers={[fillMaxWidth(), padding(0, 12, 0, 0)]}>
            <FilledTonalButton
              onClick={() => setIsLogoutDialogVisible(true)}
              colors={{
                containerColor: colors.errorContainer,
                contentColor: colors.onErrorContainer,
              }}
              modifiers={[fillMaxWidth(), height(56)]}
            >
              <Row
                horizontalArrangement={{ spacedBy: 8 }}
                verticalAlignment="center"
              >
                <Icon source={Sair} size={20} />
                <Text style={{ typography: 'titleMedium' }}>Sair</Text>
              </Row>
            </FilledTonalButton>
          </Column>
        </LazyColumn>
      </Column>
      {isLogoutDialogVisible && (
        <AlertDialog onDismissRequest={() => setIsLogoutDialogVisible(false)}>
          <AlertDialog.Title>
            <Text style={{ typography: 'headlineSmall' }}>
              Deseja sair da sua conta?
            </Text>
          </AlertDialog.Title>
          <AlertDialog.Text>
            <Text>Você precisará entrar novamente para acessar o app.</Text>
          </AlertDialog.Text>
          <AlertDialog.ConfirmButton>
            <Button
              colors={{
                containerColor: colors.error,
                contentColor: colors.onError,
              }}
              onClick={() => {
                setIsLogoutDialogVisible(false)
                sair()
              }}
            >
              <Text>Sair</Text>
            </Button>
          </AlertDialog.ConfirmButton>
          <AlertDialog.DismissButton>
            <TextButton onClick={() => setIsLogoutDialogVisible(false)}>
              <Text>Cancelar</Text>
            </TextButton>
          </AlertDialog.DismissButton>
        </AlertDialog>
      )}
    </ComposeHost>
  )
}

export default Settings
