import Chave from '@expo/material-symbols/key.xml'
import {
  Button,
  Column,
  Row,
  Switch,
  Text,
  TextButton,
  TextField,
  useMaterialColors,
} from '@expo/ui/jetpack-compose'
import {
  fillMaxWidth,
  height,
  weight,
} from '@expo/ui/jetpack-compose/modifiers'
import { Controller } from 'react-hook-form'
import { StyleSheet, View } from 'react-native'

import { CampoTexto } from '@/components/campo-texto'
import { ComposeHost } from '@/components/compose-host'
import { EspacoTeclado } from '@/components/espaco-teclado'
import { brand } from '@/lib/brand'

import { useTwoFactorForm } from './use-two-factor-form'

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
})

const TwoFactorPage = () => {
  const colors = useMaterialColors({ seedColor: brand })
  const { control, formState, onSubmit, backup, alternarBackup } =
    useTwoFactorForm()

  return (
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
            <Text style={{ typography: 'headlineMedium', fontWeight: '700' }}>
              Verificação em duas etapas
            </Text>
            <Controller
              control={control}
              name="codigo"
              render={({ field, fieldState }) => (
                // sem ref={field.ref}: o TextField do Compose não tem focus()
                <CampoTexto
                  // trocar o tipo de código remonta o campo vazio
                  key={String(backup)}
                  onValueChange={field.onChange}
                  onFocusChanged={(focused) => !focused && field.onBlur()}
                  isError={!!fieldState.error}
                  icone={Chave}
                  singleLine
                  modifiers={[fillMaxWidth()]}
                  keyboardOptions={{
                    keyboardType: backup ? 'ascii' : 'number',
                    capitalization: 'none',
                    autoCorrectEnabled: false,
                    imeAction: 'done',
                  }}
                  keyboardActions={{ onDone: () => onSubmit() }}
                >
                  <TextField.Label>
                    <Text>
                      {backup
                        ? 'Código de backup'
                        : 'Código do app autenticador'}
                    </Text>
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
              name="confiar"
              render={({ field }) => (
                <Row verticalAlignment="center" modifiers={[fillMaxWidth()]}>
                  <Text modifiers={[weight(1)]}>
                    Confiar neste aparelho por 30 dias
                  </Text>
                  <Switch
                    value={field.value}
                    onCheckedChange={field.onChange}
                  />
                </Row>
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
              <Text>
                {formState.isSubmitting ? 'Verificando...' : 'Verificar'}
              </Text>
            </Button>
            <TextButton onClick={alternarBackup} modifiers={[fillMaxWidth()]}>
              <Text>
                {backup ? 'Usar o app autenticador' : 'Usar código de backup'}
              </Text>
            </TextButton>
          </Column>
        </ComposeHost>
      </View>
    </EspacoTeclado>
  )
}

export default TwoFactorPage
