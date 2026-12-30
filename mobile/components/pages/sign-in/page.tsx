import { Button, Column, Text, TextInput } from '@expo/ui'
import { Controller } from 'react-hook-form'
import { View } from 'react-native'

import { UniversalHost } from '@/components/universal-host'

import { useSignInForm } from './use-sign-in-form'

const SignInPage = () => {
  const { control, formState, onSubmit } = useSignInForm()

  return (
    <View
      style={{
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
      }}
    >
      <UniversalHost
        matchContents={{ vertical: true }}
        // em tablet/paisagem o formulário não estica de ponta a ponta
        style={{ width: '100%', maxWidth: 480 }}
      >
        <Column spacing={12}>
          <Text>E-mail</Text>
          <Controller
            control={control}
            name="email"
            render={({ field, fieldState }) => (
              <>
                <TextInput
                  ref={field.ref}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  placeholder="Digite seu e-mail"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                {fieldState.error && (
                  <Text textStyle={{ color: 'red' }}>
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
                <TextInput
                  ref={field.ref}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  placeholder="Digite sua senha"
                  secureTextEntry
                />
                {fieldState.error && (
                  <Text textStyle={{ color: 'red' }}>
                    {fieldState.error.message}
                  </Text>
                )}
              </>
            )}
          />
          {formState.errors.root && (
            <Text textStyle={{ color: 'red' }}>
              {formState.errors.root.message}
            </Text>
          )}
          <Button
            label={formState.isSubmitting ? 'Entrando...' : 'Entrar'}
            disabled={formState.isSubmitting}
            onPress={onSubmit}
          />
        </Column>
      </UniversalHost>
    </View>
  )
}

export default SignInPage
