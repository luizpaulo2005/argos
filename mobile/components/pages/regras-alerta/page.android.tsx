import {
  Box,
  Button,
  Column,
  LazyColumn,
  LoadingIndicator,
  PullToRefreshBox,
  Row,
  Switch,
  Text,
  TextField,
  useMaterialColors,
  useNativeState,
} from '@expo/ui/jetpack-compose'
import {
  fillMaxSize,
  fillMaxWidth,
  toggleable,
  weight,
} from '@expo/ui/jetpack-compose/modifiers'
import { Controller } from 'react-hook-form'

import { CampoTexto } from '@/components/campo-texto'
import { ComposeHost } from '@/components/compose-host'
import { EspacoTeclado } from '@/components/espaco-teclado'
import { SectionCard } from '@/components/section-card'
import type { RegraAlerta } from '@/hooks/use-alertas'
import { brand } from '@/lib/brand'

import { useRegraForm, useRegras } from './use-regras'

type LinhaChaveProps = {
  titulo: string
  descricao?: string
  ativo: boolean
  bloqueado: boolean
  onChange: (ativo: boolean) => void
}

// a linha inteira alterna: por isso o Switch não recebe onCheckedChange
const LinhaChave = ({
  titulo,
  descricao,
  ativo,
  bloqueado,
  onChange,
}: LinhaChaveProps) => {
  const colors = useMaterialColors()

  return (
    <Row
      horizontalArrangement={{ spacedBy: 16 }}
      verticalAlignment="center"
      modifiers={[
        fillMaxWidth(),
        toggleable(ativo, () => onChange(!ativo), {
          role: 'switch',
          enabled: !bloqueado,
        }),
      ]}
    >
      <Column modifiers={[weight(1)]}>
        <Text style={{ typography: 'bodyLarge' }}>{titulo}</Text>
        {descricao && (
          <Text
            style={{ typography: 'bodyMedium' }}
            color={colors.onSurfaceVariant}
          >
            {descricao}
          </Text>
        )}
      </Column>
      <Switch value={ativo} enabled={!bloqueado} />
    </Row>
  )
}

type CampoNumeroProps = {
  rotulo: string
  inicial: string
  erro?: string
  bloqueado: boolean
  onChange: (texto: string) => void
  onBlur: () => void
}

const CampoNumero = ({
  rotulo,
  inicial,
  erro,
  bloqueado,
  onChange,
  onBlur,
}: CampoNumeroProps) => {
  const value = useNativeState(inicial)

  return (
    <CampoTexto
      value={value}
      onValueChange={onChange}
      onFocusChanged={(focused) => !focused && onBlur()}
      isError={!!erro}
      enabled={!bloqueado}
      singleLine
      modifiers={[fillMaxWidth()]}
      keyboardOptions={{ keyboardType: 'decimal', imeAction: 'done' }}
    >
      <TextField.Label>
        <Text>{rotulo}</Text>
      </TextField.Label>
      {erro && (
        <TextField.SupportingText>
          <Text>{erro}</Text>
        </TextField.SupportingText>
      )}
    </CampoTexto>
  )
}

const RegraCard = ({ regra }: { regra: RegraAlerta }) => {
  const colors = useMaterialColors()
  const { control, formState, titulo, descricao, campos, bloqueado, onSubmit } =
    useRegraForm(regra)
  const { errors, isDirty, isSubmitting } = formState

  return (
    <SectionCard title={titulo}>
      <Controller
        control={control}
        name="ativo"
        render={({ field }) => (
          <LinhaChave
            titulo="Ativo"
            descricao={descricao}
            ativo={field.value}
            bloqueado={bloqueado}
            onChange={field.onChange}
          />
        )}
      />
      {campos.map(({ nome, rotulo }) => (
        <Controller
          key={nome}
          control={control}
          name={nome}
          render={({ field, fieldState }) => (
            // sem ref={field.ref}: o TextField do Compose não implementa o
            // focus() que o RHF chama no 1º campo com erro
            <CampoNumero
              rotulo={rotulo}
              inicial={field.value}
              erro={fieldState.error?.message}
              bloqueado={bloqueado}
              onChange={field.onChange}
              onBlur={field.onBlur}
            />
          )}
        />
      ))}
      {errors.root && <Text color={colors.error}>{errors.root.message}</Text>}
      {isDirty && (
        <Button
          enabled={!bloqueado}
          onClick={() => onSubmit()}
          modifiers={[fillMaxWidth()]}
        >
          <Text>{isSubmitting ? 'Salvando…' : 'Salvar'}</Text>
        </Button>
      )}
    </SectionCard>
  )
}

const RegrasAlertaScreen = () => {
  const colors = useMaterialColors({ seedColor: brand })
  const {
    ehAdmin,
    regras,
    avisos,
    avisosBloqueados,
    alternarAviso,
    erroAviso,
    isLoading,
    erro,
    isRefreshing,
    refresh,
  } = useRegras()

  return (
    <EspacoTeclado>
      <ComposeHost style={{ flex: 1 }} ignoreSafeAreaKeyboardInsets>
        <PullToRefreshBox
          isRefreshing={isRefreshing}
          onRefresh={refresh}
          contentAlignment="topCenter"
          modifiers={[fillMaxSize()]}
        >
          <LazyColumn
            modifiers={[fillMaxSize()]}
            verticalArrangement={{ spacedBy: 12 }}
            contentPadding={{ start: 16, top: 16, end: 16, bottom: 32 }}
          >
            <Text color={colors.onSurfaceVariant}>
              {ehAdmin
                ? 'As regras valem para todos os dispositivos.'
                : 'Só administradores alteram as regras e os avisos.'}
            </Text>
            {isLoading && (
              <Box contentAlignment="center" modifiers={[fillMaxWidth()]}>
                <LoadingIndicator />
              </Box>
            )}
            {erro && <Text color={colors.error}>{erro}</Text>}

            {/* a key remonta o formulário quando a regra muda no servidor */}
            {regras.map((regra) => (
              <RegraCard
                key={`${regra.tipo}-${regra.updatedAt}`}
                regra={regra}
              />
            ))}

            {avisos.length > 0 && (
              <SectionCard title="Eventos no Telegram">
                <Text
                  style={{ typography: 'bodyMedium' }}
                  color={colors.onSurfaceVariant}
                >
                  Alertas novos e resolvidos também vão ao Telegram, se
                  configurado na api.
                </Text>
                {avisos.map(({ tipo, titulo, descricao, ativo }) => (
                  <LinhaChave
                    key={tipo}
                    titulo={titulo}
                    descricao={descricao}
                    ativo={ativo}
                    bloqueado={avisosBloqueados}
                    onChange={(valor) => alternarAviso(tipo, valor)}
                  />
                ))}
                {erroAviso && <Text color={colors.error}>{erroAviso}</Text>}
              </SectionCard>
            )}
          </LazyColumn>
        </PullToRefreshBox>
      </ComposeHost>
    </EspacoTeclado>
  )
}

export default RegrasAlertaScreen
