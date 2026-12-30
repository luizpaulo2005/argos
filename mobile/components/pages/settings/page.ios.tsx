import {
  Alert,
  Button,
  Form,
  LabeledContent,
  Picker,
  Section,
  Text,
} from '@expo/ui/swift-ui'
import { tag } from '@expo/ui/swift-ui/modifiers'
import { useState } from 'react'

import { sair } from '@/auth'
import { SwiftUIHost } from '@/components/swift-ui-host'
import { useThemePreference } from '@/hooks/use-theme-preference'
import { themeOptions, type ThemePreference } from '@/lib/theme-options'

import { useConta } from './use-conta'

const Settings = () => {
  const [isLogoutAlertPresented, setIsLogoutAlertPresented] = useState(false)
  const [themePreference, setThemePreference] = useThemePreference()
  const conta = useConta()

  return (
    <SwiftUIHost style={{ flex: 1 }}>
      <Form>
        <Section title="Usuário">
          {conta.map(({ label, value }) => (
            <LabeledContent key={label} label={label}>
              <Text>{value ?? '—'}</Text>
            </LabeledContent>
          ))}
        </Section>
        <Section title="Sistema">
          <Picker
            label="Tema"
            selection={themePreference}
            onSelectionChange={(value) => {
              setThemePreference(value as ThemePreference)
            }}
          >
            {themeOptions.map((option) => (
              <Text key={option.value} modifiers={[tag(option.value)]}>
                {option.label}
              </Text>
            ))}
          </Picker>
          <Alert
            title="Deseja sair da sua conta?"
            isPresented={isLogoutAlertPresented}
            onIsPresentedChange={setIsLogoutAlertPresented}
          >
            <Alert.Trigger>
              <Button
                role="destructive"
                label="Sair"
                onPress={() => setIsLogoutAlertPresented(true)}
              />
            </Alert.Trigger>
            <Alert.Actions>
              <Button label="Cancelar" role="cancel" />
              <Button
                label="Sair"
                role="destructive"
                onPress={() => {
                  sair()
                  setIsLogoutAlertPresented(false)
                }}
              />
            </Alert.Actions>
          </Alert>
        </Section>
      </Form>
    </SwiftUIHost>
  )
}

export default Settings
