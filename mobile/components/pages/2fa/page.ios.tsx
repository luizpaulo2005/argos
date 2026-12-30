import { Button, Text, TextField, Toggle, VStack } from '@expo/ui/swift-ui'
import {
  autocorrectionDisabled,
  buttonStyle,
  controlSize,
  disabled,
  font,
  foregroundStyle,
  frame,
  keyboardType,
  textContentType,
  textFieldStyle,
  textInputAutocapitalization,
} from '@expo/ui/swift-ui/modifiers'
import { Controller } from 'react-hook-form'
import { View } from 'react-native'

import { EspacoTeclado } from '@/components/espaco-teclado'
import { SwiftUIHost } from '@/components/swift-ui-host'

import { useTwoFactorForm } from './use-two-factor-form'

const TwoFactorPage = () => {
  const { control, formState, onSubmit, backup, alternarBackup } =
    useTwoFactorForm()

  return (
    <EspacoTeclado>
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          padding: 20,
        }}
      >
        <SwiftUIHost
          matchContents={{ vertical: true }}
          ignoreSafeArea="keyboard"
          // em tablet/paisagem o formulário não estica de ponta a ponta
          style={{ width: '100%', maxWidth: 480 }}
        >
          <VStack spacing={12} alignment="leading">
            <Text modifiers={[font({ textStyle: 'title', weight: 'bold' })]}>
              Verificação em duas etapas
            </Text>
            <Text>
              {backup ? 'Código de backup' : 'Código do app autenticador'}
            </Text>
            <Controller
              control={control}
              name="codigo"
              render={({ field, fieldState }) => (
                <>
                  <TextField
                    // trocar o tipo de código remonta o campo vazio
                    key={String(backup)}
                    ref={field.ref}
                    onTextChange={field.onChange}
                    onFocusChange={(focused) => !focused && field.onBlur()}
                    placeholder={backup ? 'Código de backup' : '6 dígitos'}
                    modifiers={[
                      textFieldStyle('roundedBorder'),
                      textInputAutocapitalization('never'),
                      autocorrectionDisabled(),
                      keyboardType(backup ? 'default' : 'numeric'),
                      textContentType('oneTimeCode'),
                    ]}
                  />
                  {fieldState.error && (
                    <Text modifiers={[foregroundStyle('red')]}>
                      {fieldState.error.message}
                    </Text>
                  )}
                </>
              )}
            />
            <Controller
              control={control}
              name="confiar"
              render={({ field }) => (
                <Toggle
                  label="Confiar neste aparelho por 30 dias"
                  isOn={field.value}
                  onIsOnChange={field.onChange}
                />
              )}
            />
            {formState.errors.root && (
              <Text modifiers={[foregroundStyle('red')]}>
                {formState.errors.root.message}
              </Text>
            )}
            <Button
              modifiers={[
                buttonStyle('glassProminent'),
                controlSize('large'),
                disabled(formState.isSubmitting),
              ]}
              onPress={() => onSubmit()}
            >
              <Text modifiers={[frame({ maxWidth: Infinity })]}>
                {formState.isSubmitting ? 'Verificando...' : 'Verificar'}
              </Text>
            </Button>
            <Button
              modifiers={[buttonStyle('glass'), controlSize('large')]}
              onPress={alternarBackup}
            >
              <Text modifiers={[frame({ maxWidth: Infinity })]}>
                {backup ? 'Usar o app autenticador' : 'Usar código de backup'}
              </Text>
            </Button>
          </VStack>
        </SwiftUIHost>
      </View>
    </EspacoTeclado>
  )
}

export default TwoFactorPage
