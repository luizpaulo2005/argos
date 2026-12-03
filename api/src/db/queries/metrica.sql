-- name: InserirMetrica :exec
INSERT INTO metrica (
  "dispositivoId", "coletadoEm", "cpuUso", load1, "memoriaUsada",
  "memoriaTotal", "swapUsada", "swapTotal", "redeRecebidosBps",
  "redeEnviadosBps"
) VALUES ($1, now(), $2, $3, $4, $5, $6, $7, $8, $9);

-- Médias por faixa de tempo; a rota escolhe a faixa para o gráfico ter ~120 pontos
-- name: ObterMetricas :many
SELECT
  date_bin(
    sqlc.arg(intervalo_segundos)::float8 * interval '1 second',
    "coletadoEm",
    '2000-01-01'::timestamptz
  )::timestamptz AS momento,
  avg("cpuUso")::float8 AS "cpuUso",
  avg(load1)::float8 AS load1,
  avg("memoriaUsada")::bigint AS "memoriaUsada",
  max("memoriaTotal")::bigint AS "memoriaTotal",
  avg("swapUsada")::bigint AS "swapUsada",
  avg("redeRecebidosBps")::bigint AS "redeRecebidosBps",
  avg("redeEnviadosBps")::bigint AS "redeEnviadosBps"
FROM metrica
WHERE "dispositivoId" = sqlc.arg(dispositivo_id)
  AND "coletadoEm" >= now() - sqlc.arg(periodo_segundos)::float8 * interval '1 second'
GROUP BY momento
ORDER BY momento;
