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

export { formatarPorcentagem, formatarTempoRelativo }
