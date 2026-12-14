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

const formatarPorcentagem = (valor: number) =>
  `${valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`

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

const relativo = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' })

const formatarTempoRelativo = (data: string) => {
  const segundos = Math.round((new Date(data).getTime() - Date.now()) / 1000)
  const absoluto = Math.abs(segundos)

  if (absoluto < 60) return relativo.format(segundos, 'second')
  if (absoluto < 3600) {
    return relativo.format(Math.round(segundos / 60), 'minute')
  }
  if (absoluto < 86400) {
    return relativo.format(Math.round(segundos / 3600), 'hour')
  }
  return relativo.format(Math.round(segundos / 86400), 'day')
}

export {
  formatarBytes,
  formatarDuracao,
  formatarPorcentagem,
  formatarTemperatura,
  formatarTempoRelativo,
}
