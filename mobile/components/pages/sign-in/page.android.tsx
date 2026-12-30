import Cadeado from '@expo/material-symbols/lock.xml'
import Email from '@expo/material-symbols/mail.xml'
import Mostrar from '@expo/material-symbols/visibility.xml'
import Ocultar from '@expo/material-symbols/visibility_off.xml'
import {
  Button,
  Column,
  Icon,
  IconButton,
  Text,
  TextField,
  useMaterialColors,
} from '@expo/ui/jetpack-compose'
import { fillMaxWidth, height } from '@expo/ui/jetpack-compose/modifiers'
import { useState } from 'react'
import { Controller } from 'react-hook-form'
import { StyleSheet, View } from 'react-native'

import { CampoTexto } from '@/components/campo-texto'
import { ComposeHost } from '@/components/compose-host'
import { EspacoTeclado } from '@/components/espaco-teclado'
import { brand } from '@/lib/brand'

import { useSignInForm } from './use-sign-in-form'

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
})

const SignInPage = () => {
  const colors = useMaterialColors({ seedColor: brand })
  const { control, formState, onSubmit } = useSignInForm()
  const [mostrarSenha, setMostrarSenha] = useState(false)

  return (
    // com o teclado aberto o formulário sobe e continua centralizado no
    // espaço que sobra
    <EspacoTeclado>
      <View style={styles.container}>
        <ComposeHost
          matchContents={{ vertical: true }}
          ignoreSafeAreaKeyboardInsets
          // em tablet/paisagem o formulário não estica de ponta a ponta
          style={{ width: '100%', maxWidth: 480 }}
        >
          <Column
            verticalArrangement={{ spacedBy: 12 }}
            modifiers={[fillMaxWidth()]}
          >
            <Text style={{ typography: 'displaySmall', fontWeight: '700' }}>
              Argos
            </Text>
            <Controller
              control={control}
              name="email"
              render={({ field, fieldState }) => (
                // sem ref={field.ref}: o RHF foca o 1º campo com erro via
                // ref.focus(), que o TextField do Compose não implementa
                // (rejeita "No handler registered for AsyncFunction 'focus'")
                <CampoTexto
                  onValueChange={field.onChange}
                  onFocusChanged={(focused) => !focused && field.onBlur()}
                  isError={!!fieldState.error}
                  icone={Email}
                  singleLine
                  modifiers={[fillMaxWidth()]}
                  keyboardOptions={{
                    keyboardType: 'email',
                    capitalization: 'none',
                    autoCorrectEnabled: false,
                    imeAction: 'next',
                  }}
                >
                  <TextField.Label>
                    <Text>E-mail</Text>
                  </TextField.Label>
                  {fieldState.error && (
                    <TextField.SupportingText>
                      <Text>{fieldState.error.message}</Text>
                    </TextField.SupportingText>
                  )}
                </CampoTexto>
              )}
            />

            <Controller
              control={control}
              name="senha"
              render={({ field, fieldState }) => (
                <CampoTexto
                  onValueChange={field.onChange}
                  onFocusChanged={(focused) => !focused && field.onBlur()}
                  isError={!!fieldState.error}
                  icone={Cadeado}
                  acao={
                    <IconButton onClick={() => setMostrarSenha((v) => !v)}>
                      <Icon
                        source={mostrarSenha ? Ocultar : Mostrar}
                        contentDescription={
                          mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'
                        }
                      />
                    </IconButton>
                  }
                  singleLine
                  visualTransformation={mostrarSenha ? undefined : 'password'}
                  modifiers={[fillMaxWidth()]}
                  keyboardOptions={{
                    keyboardType: 'password',
                    capitalization: 'none',
                    autoCorrectEnabled: false,
                    imeAction: 'go',
                  }}
                  keyboardActions={{ onGo: () => onSubmit() }}
                >
                  <TextField.Label>
                    <Text>Senha</Text>
                  </TextField.Label>
                  {fieldState.error && (
                    <TextField.SupportingText>
                      <Text>{fieldState.error.message}</Text>
                    </TextField.SupportingText>
                  )}
                </CampoTexto>
              )}
            />
            {formState.errors.root && (
              <Text color={colors.error}>{formState.errors.root.message}</Text>
            )}
            <Button
              enabled={!formState.isSubmitting}
              modifiers={[fillMaxWidth(), height(56)]}
              onClick={() => onSubmit()}
            >
              <Text>{formState.isSubmitting ? 'Entrando...' : 'Entrar'}</Text>
            </Button>
          </Column>
        </ComposeHost>
      </View>
    </EspacoTeclado>
  )
}

export default SignInPage
