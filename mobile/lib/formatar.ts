const formatarPorcentagem = (valor: number) =>
  `${valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`

const formatarTempoRelativo = (data: string) => {
  const segundos = Math.max(
    0,
    Math.round((Date.now() - new Date(data).getTime()) / 1000),
  )

  if (segundos < 60) return 'agora há pouco'
  if (segundos < 3600) return `há ${Math.round(segundos / 60)} min`
  if (segundos < 86400) return `há ${Math.round(segundos / 3600)} h`
  const dias = Math.round(segundos / 86400)
  return dias === 1 ? 'há 1 dia' : `há ${dias} dias`
}

const unidadesBytes = ['B', 'KB', 'MB', 'GB', 'TB']

const formatarBytes = (bytes: number) => {
  let valor = bytes
  let unidade = 0

  while (valor >= 1024 && unidade < unidadesBytes.length - 1) {
    valor /= 1024
    unidade++
  }

  return `${valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${unidadesBytes[unidade]}`
}

// nulo/0 = máquina sem sensor ou agente anterior à 0.7.0
const formatarTemperatura = (celsius?: number | null) =>
  celsius ? `${Math.round(celsius)} °C` : '—'

const formatarDuracao = (segundos: number) => {
  const dias = Math.floor(segundos / 86400)
  const horas = Math.floor((segundos % 86400) / 3600)
  const minutos = Math.floor((segundos % 3600) / 60)

  if (dias) return `${dias}d ${horas}h`
  if (horas) return `${horas}h ${minutos}min`
  return `${minutos}min`
}

export {
  formatarBytes,
  formatarDuracao,
  formatarPorcentagem,
  formatarTemperatura,
  formatarTempoRelativo,
}
