import {
  AlertDialog,
  Column,
  HorizontalDivider,
  LazyColumn,
  ListItem,
  RadioButton,
  Row,
  Text,
  TextButton,
  useMaterialColors,
} from '@expo/ui/jetpack-compose'
import {
  clickable,
  fillMaxSize,
  fillMaxWidth,
  padding,
  weight,
} from '@expo/ui/jetpack-compose/modifiers'
import { useState } from 'react'

import { sair } from '@/auth'
import { BarraTitulo } from '@/components/barra-titulo'
import { ComposeHost } from '@/components/compose-host'
import { useThemePreference } from '@/hooks/use-theme-preference'
import { brand } from '@/lib/brand'
import { themeOptions } from '@/lib/theme-options'

import { useConta } from './use-conta'

const SectionHeader = ({ title }: { title: string }) => {
  const colors = useMaterialColors()

  return (
    <Text
      color={colors.primary}
      style={{ typography: 'titleSmall' }}
      modifiers={[padding(16, 16, 16, 8)]}
    >
      {title}
    </Text>
  )
}

const Item = ({ label, value }: { label: string; value?: string | null }) => (
  <ListItem>
    <ListItem.HeadlineContent>
      <Text>{label}</Text>
    </ListItem.HeadlineContent>
    <ListItem.SupportingContent>
      <Text>{value ?? '—'}</Text>
    </ListItem.SupportingContent>
  </ListItem>
)

const Settings = () => {
  const colors = useMaterialColors({ seedColor: brand })
  const [isLogoutDialogVisible, setIsLogoutDialogVisible] = useState(false)
  const [isThemeDialogVisible, setIsThemeDialogVisible] = useState(false)
  const [themePreference, setThemePreference] = useThemePreference()
  const selectedTheme = themeOptions.find(
    (option) => option.value === themePreference,
  )
  const conta = useConta()

  return (
    <ComposeHost style={{ flex: 1 }}>
      <Column modifiers={[fillMaxSize()]}>
        <BarraTitulo titulo="Configurações" />
        <LazyColumn modifiers={[fillMaxWidth(), weight(1)]}>
          <SectionHeader title="Usuário" />
          {conta.map(({ label, value }) => (
            <Item key={label} label={label} value={value} />
          ))}
          <HorizontalDivider />
          <SectionHeader title="Sistema" />
          <ListItem
            modifiers={[clickable(() => setIsThemeDialogVisible(true))]}
          >
            <ListItem.HeadlineContent>
              <Text>Tema</Text>
            </ListItem.HeadlineContent>
            <ListItem.SupportingContent>
              <Text>{selectedTheme?.label ?? '—'}</Text>
            </ListItem.SupportingContent>
          </ListItem>
          <ListItem
            modifiers={[clickable(() => setIsLogoutDialogVisible(true))]}
          >
            <ListItem.HeadlineContent>
              <Text color={colors.error}>Sair</Text>
            </ListItem.HeadlineContent>
          </ListItem>
        </LazyColumn>
      </Column>
      {/* tema como nos apps do Google: diálogo com radio, aplica ao tocar */}
      {isThemeDialogVisible && (
        <AlertDialog onDismissRequest={() => setIsThemeDialogVisible(false)}>
          <AlertDialog.Title>
            <Text>Tema</Text>
          </AlertDialog.Title>
          <AlertDialog.Text>
            <Column>
              {themeOptions.map((option) => {
                const escolher = () => {
                  setThemePreference(option.value)
                  setIsThemeDialogVisible(false)
                }

                return (
                  <Row
                    key={option.value}
                    modifiers={[fillMaxWidth(), clickable(escolher)]}
                    horizontalArrangement={{ spacedBy: 12 }}
                    verticalAlignment="center"
                  >
                    <RadioButton
                      selected={option.value === themePreference}
                      onClick={escolher}
                    />
                    <Text style={{ typography: 'bodyLarge' }}>
                      {option.label}
                    </Text>
                  </Row>
                )
              })}
            </Column>
          </AlertDialog.Text>
          <AlertDialog.DismissButton>
            <TextButton onClick={() => setIsThemeDialogVisible(false)}>
              <Text>Cancelar</Text>
            </TextButton>
          </AlertDialog.DismissButton>
        </AlertDialog>
      )}
      {isLogoutDialogVisible && (
        <AlertDialog onDismissRequest={() => setIsLogoutDialogVisible(false)}>
          <AlertDialog.Title>
            <Text>Deseja sair da sua conta?</Text>
          </AlertDialog.Title>
          <AlertDialog.Text>
            <Text>Você precisará entrar novamente para acessar o app.</Text>
          </AlertDialog.Text>
          <AlertDialog.ConfirmButton>
            <TextButton
              onClick={() => {
                setIsLogoutDialogVisible(false)
                sair()
              }}
            >
              <Text color={colors.error}>Sair</Text>
            </TextButton>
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
