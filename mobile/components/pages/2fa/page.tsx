import { Button, Column, Switch, Text, TextInput } from '@expo/ui'
import { Controller } from 'react-hook-form'

import { UniversalHost } from '@/components/universal-host'

import { useTwoFactorForm } from './use-two-factor-form'

const TwoFactorPage = () => {
  const { control, formState, onSubmit, backup, alternarBackup } =
    useTwoFactorForm()

  return (
    <UniversalHost style={{ flex: 1 }}>
      <Column spacing={12}>
        <Text>
          {backup ? 'Código de backup' : 'Código do app autenticador'}
        </Text>
        <Controller
          control={control}
          name="codigo"
          render={({ field, fieldState }) => (
            <>
              <TextInput
                key={String(backup)}
                ref={field.ref}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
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
        <Controller
          control={control}
          name="confiar"
          render={({ field }) => (
            <Switch
              label="Confiar neste aparelho por 30 dias"
              value={field.value}
              onValueChange={field.onChange}
            />
          )}
        />
        {formState.errors.root && (
          <Text textStyle={{ color: 'red' }}>
            {formState.errors.root.message}
          </Text>
        )}
        <Button
          label={formState.isSubmitting ? 'Verificando...' : 'Verificar'}
          disabled={formState.isSubmitting}
          onPress={onSubmit}
        />
        <Button
          variant="text"
          label={backup ? 'Usar o app autenticador' : 'Usar código de backup'}
          onPress={alternarBackup}
        />
      </Column>
    </UniversalHost>
  )
}

export default TwoFactorPage
