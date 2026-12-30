type Ponto = { x: number; y: number }

type Area = { largura: number; altura: number; maximo: number }

// topo do eixo num número redondo (1, 2 ou 5 × potência de 10)
const arredondarMaximo = (valor: number) => {
  if (valor <= 0) return 1
  const potencia = 10 ** Math.floor(Math.log10(valor))
  const passo = [1, 2, 5, 10].find((n) => n * potencia >= valor) ?? 10
  return passo * potencia
}

// posição de cada coleta no eixo do tempo
const posicoes = (momentos: number[], largura: number) => {
  const inicio = momentos[0] ?? 0
  const duracao = (momentos.at(-1) ?? 0) - inicio || 1
  return momentos.map((momento) => ((momento - inicio) / duracao) * largura)
}

// quebra a linha onde não houve leitura ou o dispositivo ficou sem coletar
const trechos = (
  momentos: number[],
  valores: (number | null)[],
  { largura, altura, maximo }: Area,
) => {
  const xs = posicoes(momentos, largura)
  const intervalos = momentos.slice(1).map((m, i) => m - momentos[i])
  // tolera uma coleta perdida
  const limite = Math.min(...intervalos) * 2.5
  const resultado: Ponto[][] = []
  let atual: Ponto[] = []

  valores.forEach((valor, i) => {
    const buraco = i > 0 && momentos[i] - momentos[i - 1] > limite
    if ((valor === null || buraco) && atual.length) {
      resultado.push(atual)
      atual = []
    }
    if (valor === null) return
    const y = altura - (Math.min(Math.max(valor, 0), maximo) / maximo) * altura
    atual.push({ x: xs[i], y })
  })
  if (atual.length) resultado.push(atual)

  return resultado
}

const coordenadas = (pontos: Ponto[]) =>
  pontos.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`)

// repete o primeiro ponto: um trecho de uma só coleta vira um pontinho
const caminhoLinha = (lista: Ponto[][]) =>
  lista
    .map(coordenadas)
    .map((c) => `M${c[0]}L${c.length > 1 ? c.slice(1).join('L') : c[0]}`)
    .join('')

const caminhoArea = (lista: Ponto[][], altura: number) =>
  lista
    .map((pontos) => {
      const inicio = pontos[0].x.toFixed(1)
      const fim = pontos[pontos.length - 1].x.toFixed(1)
      return `M${inicio} ${altura}L${coordenadas(pontos).join('L')}L${fim} ${altura}Z`
    })
    .join('')

// coleta mais próxima do toque
const indiceMaisProximo = (xs: number[], x: number) =>
  xs.reduce(
    (melhor, atual, i) =>
      Math.abs(atual - x) < Math.abs(xs[melhor] - x) ? i : melhor,
    0,
  )

export {
  arredondarMaximo,
  caminhoArea,
  caminhoLinha,
  indiceMaisProximo,
  posicoes,
  trechos,
}
