import { useTheme } from 'expo-router'
import { useState } from 'react'
import {
  type GestureResponderEvent,
  type LayoutChangeEvent,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native'
import Svg, { Circle, Line, Path } from 'react-native-svg'

import {
  arredondarMaximo,
  caminhoArea,
  caminhoLinha,
  indiceMaisProximo,
  posicoes,
  trechos,
} from '@/lib/grafico'

type Grafico = {
  titulo: string
  unidade: string
  // null = sem leitura naquele ponto (o gráfico deixa o buraco)
  series: { rotulo: string; valores: (number | null)[] }[]
  // topo fixo do eixo; sem ele, acompanha o maior valor
  maximo?: number
}

type GraficoMetricaProps = Grafico & {
  momentos: string[]
  periodoLongo: boolean
  // carregando, erro ou período sem coletas
  mensagem: string | null
}

const ALTURA = 140
// folga para a linha e o marcador não cortarem na borda
const FOLGA = 5

// pares validados para daltonismo e contraste nos dois temas
const cores = { light: ['#7c3aed', '#0d9488'], dark: ['#8b5cf6', '#0d9488'] }

const formatoHora = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
})

const formatoDiaHora = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

const formatarNumero = (valor: number) =>
  valor.toLocaleString('pt-BR', { maximumFractionDigits: valor < 1 ? 2 : 1 })

const GraficoMetrica = ({
  titulo,
  unidade,
  series,
  maximo,
  momentos,
  periodoLongo,
  mensagem,
}: GraficoMetricaProps) => {
  const { colors } = useTheme()
  const paleta = cores[useColorScheme() === 'dark' ? 'dark' : 'light']
  const [largura, setLargura] = useState(0)
  const [toque, setToque] = useState<number | null>(null)

  const tempos = momentos.map((momento) => new Date(momento).getTime())
  const topo =
    maximo ??
    arredondarMaximo(
      Math.max(0, ...series.flatMap((s) => s.valores.map(Number))),
    )
  const area = { largura, altura: ALTURA, maximo: topo }
  const xs = posicoes(tempos, largura)

  // com o dedo no gráfico mostra aquele ponto; sem, a última coleta
  const tocado = toque === null ? null : indiceMaisProximo(xs, toque)
  const indice = tocado ?? momentos.length - 1
  const momento = momentos[indice]
  const formatarEixo = (valor: string) =>
    (periodoLongo ? formatoDiaHora : formatoHora).format(new Date(valor))

  const leituras = series.map(({ rotulo, valores }) => {
    const valor = valores[indice] ?? null
    return {
      rotulo,
      valor,
      texto: valor === null ? '—' : `${formatarNumero(valor)} ${unidade}`,
    }
  })

  const medir = ({ nativeEvent }: LayoutChangeEvent) =>
    setLargura(Math.max(0, nativeEvent.layout.width - FOLGA * 2))
  const tocar = ({ nativeEvent }: GestureResponderEvent) =>
    setToque(nativeEvent.locationX - FOLGA)
  const soltar = () => setToque(null)

  const texto = { color: colors.text }

  return (
    <View
      accessible
      accessibilityLabel={
        mensagem
          ? `${titulo}: ${mensagem}`
          : `Gráfico de ${titulo}. ${leituras.map((l) => `${l.rotulo}: ${l.texto}`).join(', ')}`
      }
      style={styles.grafico}
    >
      <View style={styles.linha}>
        <Text style={[styles.titulo, texto]}>{titulo}</Text>
        {!mensagem && momento && (
          <Text style={[styles.legenda, texto]}>
            {tocado === null
              ? 'Última coleta'
              : formatoDiaHora.format(new Date(momento))}
          </Text>
        )}
      </View>

      {mensagem ? (
        <View style={styles.vazio}>
          <Text style={[styles.legenda, texto]}>{mensagem}</Text>
        </View>
      ) : (
        <>
          <View style={styles.leituras}>
            {leituras.map((leitura, i) => (
              <View key={leitura.rotulo} style={styles.leitura}>
                {series.length > 1 && (
                  <>
                    <View
                      style={[styles.marca, { backgroundColor: paleta[i] }]}
                    />
                    <Text style={[styles.legenda, texto]}>
                      {leitura.rotulo}
                    </Text>
                  </>
                )}
                <Text style={[styles.valor, texto]}>{leitura.texto}</Text>
              </View>
            ))}
          </View>

          <View
            onLayout={medir}
            onStartShouldSetResponder={() => true}
            onResponderGrant={tocar}
            onResponderMove={tocar}
            onResponderRelease={soltar}
            onResponderTerminate={soltar}
          >
            {/* sem toque nos filhos: locationX sai sempre relativo a esta área */}
            <View pointerEvents="none">
              <Svg
                width={largura + FOLGA * 2}
                height={ALTURA + FOLGA * 2}
                viewBox={`${-FOLGA} ${-FOLGA} ${largura + FOLGA * 2} ${ALTURA + FOLGA * 2}`}
              >
                {[0, 0.5, 1].map((fracao) => (
                  <Line
                    key={fracao}
                    x1={0}
                    x2={largura}
                    y1={ALTURA * fracao}
                    y2={ALTURA * fracao}
                    stroke={colors.border}
                    strokeWidth={StyleSheet.hairlineWidth}
                  />
                ))}
                {largura > 0 &&
                  series.map(({ rotulo, valores }, i) => {
                    const lista = trechos(tempos, valores, area)

                    return [
                      // duas áreas sobrepostas confundem: só com uma série
                      series.length === 1 && (
                        <Path
                          key={`${rotulo}-area`}
                          d={caminhoArea(lista, ALTURA)}
                          fill={paleta[i]}
                          fillOpacity={0.15}
                        />
                      ),
                      <Path
                        key={rotulo}
                        d={caminhoLinha(lista)}
                        stroke={paleta[i]}
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill="none"
                      />,
                    ]
                  })}
                {tocado !== null && (
                  <Line
                    x1={xs[tocado]}
                    x2={xs[tocado]}
                    y1={0}
                    y2={ALTURA}
                    stroke={colors.text}
                    strokeOpacity={0.4}
                  />
                )}
                {tocado !== null &&
                  leituras.map(
                    ({ rotulo, valor }, i) =>
                      valor !== null && (
                        <Circle
                          key={rotulo}
                          cx={xs[tocado]}
                          cy={ALTURA - (Math.min(valor, topo) / topo) * ALTURA}
                          r={4}
                          fill={paleta[i]}
                          stroke={colors.card}
                          strokeWidth={2}
                        />
                      ),
                  )}
              </Svg>
              <Text style={[styles.topo, texto]}>
                {`${formatarNumero(topo)} ${unidade}`}
              </Text>
            </View>
          </View>

          <View style={styles.linha}>
            <Text style={[styles.legenda, texto]}>
              {momentos[0] && formatarEixo(momentos[0])}
            </Text>
            <Text style={[styles.legenda, texto]}>
              {momentos.length > 1 &&
                formatarEixo(momentos[momentos.length - 1])}
            </Text>
          </View>
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  grafico: { width: '100%', gap: 6, paddingVertical: 4 },
  linha: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  leituras: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 },
  leitura: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  marca: { width: 10, height: 10, borderRadius: 5 },
  titulo: { fontSize: 16, fontWeight: '600' },
  valor: { fontSize: 17, fontWeight: '600', fontVariant: ['tabular-nums'] },
  legenda: { fontSize: 12, opacity: 0.7 },
  topo: {
    position: 'absolute',
    top: FOLGA + 2,
    right: FOLGA,
    fontSize: 11,
    opacity: 0.7,
  },
  vazio: { height: ALTURA, alignItems: 'center', justifyContent: 'center' },
})

export { type Grafico, GraficoMetrica }
