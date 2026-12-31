import {
  Button,
  Form,
  HStack,
  ProgressView,
  Section,
  Spacer,
  Text,
  TextField,
  Toggle,
  useNativeState,
} from '@expo/ui/swift-ui'
import {
  accessibilityLabel,
  disabled,
  foregroundStyle,
  frame,
  keyboardType,
  multilineTextAlignment,
  refreshable,
  scrollDismissesKeyboard,
} from '@expo/ui/swift-ui/modifiers'
import type { ComponentProps } from 'react'
import { Controller } from 'react-hook-form'

import { EspacoTeclado } from '@/components/espaco-teclado'
import { SwiftUIHost } from '@/components/swift-ui-host'
import type { RegraAlerta } from '@/hooks/use-alertas'

import { useRegraForm, useRegras } from './use-regras'

const vermelho = foregroundStyle('red')

type CampoNumeroProps = Omit<ComponentProps<typeof TextField>, 'text'> & {
  rotulo: string
  inicial: string
  bloqueado: boolean
}

const CampoNumero = ({
  rotulo,
  inicial,
  bloqueado,
  ...props
}: CampoNumeroProps) => {
  const text = useNativeState(inicial)

  return (
    <HStack>
      <Text>{rotulo}</Text>
      <Spacer />
      <TextField
        text={text}
        modifiers={[
          keyboardType('decimal-pad'),
          multilineTextAlignment('trailing'),
          frame({ width: 100 }),
          accessibilityLabel(rotulo),
          disabled(bloqueado),
        ]}
        {...props}
      />
    </HStack>
  )
}

const RegraSection = ({ regra }: { regra: RegraAlerta }) => {
  const { control, formState, titulo, descricao, campos, bloqueado, onSubmit } =
    useRegraForm(regra)
  const { errors, isDirty, isSubmitting } = formState

  return (
    <Section title={titulo} footer={<Text>{descricao ?? ''}</Text>}>
      <Controller
        control={control}
        name="ativo"
        render={({ field }) => (
          <Toggle
            label="Ativo"
            isOn={field.value}
            onIsOnChange={field.onChange}
            modifiers={[disabled(bloqueado)]}
          />
        )}
      />
      {campos.map(({ nome, rotulo }) => (
        <Controller
          key={nome}
          control={control}
          name={nome}
          render={({ field, fieldState }) => (
            <>
              <CampoNumero
                ref={field.ref}
                rotulo={rotulo}
                inicial={field.value}
                bloqueado={bloqueado}
                onTextChange={field.onChange}
                onFocusChange={(focused) => !focused && field.onBlur()}
              />
              {fieldState.error && (
                <Text modifiers={[vermelho]}>{fieldState.error.message}</Text>
              )}
            </>
          )}
        />
      ))}
      {errors.root && <Text modifiers={[vermelho]}>{errors.root.message}</Text>}
      {isDirty && (
        <Button
          label={isSubmitting ? 'Salvando…' : 'Salvar'}
          onPress={() => onSubmit()}
          modifiers={[disabled(bloqueado)]}
        />
      )}
    </Section>
  )
}

const RegrasAlertaScreen = () => {
  const {
    ehAdmin,
    regras,
    avisos,
    avisosBloqueados,
    alternarAviso,
    erroAviso,
    isLoading,
    erro,
    refresh,
  } = useRegras()

  return (
    <EspacoTeclado>
      <SwiftUIHost style={{ flex: 1 }} ignoreSafeArea="keyboard">
        <Form
          modifiers={[
            refreshable(refresh),
            scrollDismissesKeyboard('interactively'),
          ]}
        >
          <Section>
            <Text>
              {ehAdmin
                ? 'As regras valem para todos os dispositivos.'
                : 'Só administradores alteram as regras e os avisos.'}
            </Text>
            {isLoading && <ProgressView />}
            {erro && <Text modifiers={[vermelho]}>{erro}</Text>}
          </Section>

          {/* a key remonta o formulário quando a regra muda no servidor */}
          {regras.map((regra) => (
            <RegraSection
              key={`${regra.tipo}-${regra.updatedAt}`}
              regra={regra}
            />
          ))}

          {avisos.length > 0 && (
            <Section
              title="Eventos no Telegram"
              footer={
                <Text>
                  Alertas novos e resolvidos também vão ao Telegram, se
                  configurado na api.
                </Text>
              }
            >
              {avisos.map(({ tipo, titulo, descricao, ativo }) => (
                <Toggle
                  key={tipo}
                  isOn={ativo}
                  onIsOnChange={(valor) => alternarAviso(tipo, valor)}
                  modifiers={[disabled(avisosBloqueados)]}
                >
                  <Text>{titulo}</Text>
                  <Text>{descricao}</Text>
                </Toggle>
              ))}
              {erroAviso && <Text modifiers={[vermelho]}>{erroAviso}</Text>}
            </Section>
          )}
        </Form>
      </SwiftUIHost>
    </EspacoTeclado>
  )
}

export default RegrasAlertaScreen
