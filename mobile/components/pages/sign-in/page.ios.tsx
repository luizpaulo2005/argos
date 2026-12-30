import { Button, SecureField, Text, TextField, VStack } from '@expo/ui/swift-ui'
import {
  autocorrectionDisabled,
  buttonStyle,
  controlSize,
  disabled,
  font,
  foregroundStyle,
  frame,
  keyboardType,
  onSubmit as aoEnviar,
  submitLabel,
  textContentType,
  textFieldStyle,
  textInputAutocapitalization,
} from '@expo/ui/swift-ui/modifiers'
import { Controller } from 'react-hook-form'
import { View } from 'react-native'

import { EspacoTeclado } from '@/components/espaco-teclado'
import { SwiftUIHost } from '@/components/swift-ui-host'

import { useSignInForm } from './use-sign-in-form'

const SignInPage = () => {
  const { control, formState, onSubmit } = useSignInForm()

  // com o teclado aberto o formulário sobe e continua centralizado no espaço
  // que sobra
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
            <Text
              modifiers={[font({ textStyle: 'largeTitle', weight: 'bold' })]}
            >
              Argos
            </Text>
            <Text>E-mail</Text>
            <Controller
              control={control}
              name="email"
              render={({ field, fieldState }) => (
                <>
                  <TextField
                    ref={field.ref}
                    onTextChange={field.onChange}
                    onFocusChange={(focused) => !focused && field.onBlur()}
                    placeholder="Digite seu e-mail"
                    modifiers={[
                      textFieldStyle('roundedBorder'),
                      textInputAutocapitalization('never'),
                      autocorrectionDisabled(),
                      keyboardType('email-address'),
                      textContentType('username'),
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
            <Text>Senha</Text>
            <Controller
              control={control}
              name="senha"
              render={({ field, fieldState }) => (
                <>
                  <SecureField
                    ref={field.ref}
                    onTextChange={field.onChange}
                    onFocusChange={(focused) => !focused && field.onBlur()}
                    placeholder="Digite sua senha"
                    modifiers={[
                      textFieldStyle('roundedBorder'),
                      textContentType('password'),
                      submitLabel('go'),
                      aoEnviar(() => onSubmit()),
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
                {formState.isSubmitting ? 'Entrando...' : 'Entrar'}
              </Text>
            </Button>
          </VStack>
        </SwiftUIHost>
      </View>
    </EspacoTeclado>
  )
}

export default SignInPage
