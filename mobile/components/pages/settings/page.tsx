import { Button, FieldGroup, Picker, Row, Spacer, Text } from '@expo/ui'
import { Alert } from 'react-native'

import { sair } from '@/auth'
import { UniversalHost } from '@/components/universal-host'
import { useThemePreference } from '@/hooks/use-theme-preference'
import { themeOptions, type ThemePreference } from '@/lib/theme-options'

import { useConta } from './use-conta'

const confirmLogout = () =>
  Alert.alert('Deseja sair da sua conta?', undefined, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Sair', style: 'destructive', onPress: () => sair() },
  ])

const Settings = () => {
  const [themePreference, setThemePreference] = useThemePreference()
  const conta = useConta()

  return (
    <UniversalHost style={{ flex: 1 }}>
      <FieldGroup>
        <FieldGroup.Section title="Usuário">
          {conta.map(({ label, value }) => (
            <Row key={label}>
              <Text>{label}</Text>
              <Spacer flexible />
              <Text textStyle={{ color: '#8E8E93' }}>{value ?? '—'}</Text>
            </Row>
          ))}
        </FieldGroup.Section>
        <FieldGroup.Section title="Sistema">
          <Row>
            <Text>Tema</Text>
            <Spacer flexible />
            <Picker
              selectedValue={themePreference}
              onValueChange={(value) => {
                setThemePreference(value as ThemePreference)
              }}
            >
              {themeOptions.map((option) => (
                <Picker.Item
                  key={option.value}
                  label={option.label}
                  value={option.value}
                />
              ))}
            </Picker>
          </Row>
          <Button variant="text" label="Sair" onPress={confirmLogout} />
        </FieldGroup.Section>
      </FieldGroup>
    </UniversalHost>
  )
}

export default Settings
