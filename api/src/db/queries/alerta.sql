-- name: ObterRegrasAlerta :many
SELECT tipo, limite, minutos, ativo, "updatedAt"
FROM "regraAlerta"
ORDER BY array_position(ARRAY['offline', 'cpu', 'memoria', 'disco', 'temperatura'], tipo);

-- name: AtualizarRegraAlerta :execrows
UPDATE "regraAlerta" SET
  limite = $2,
  minutos = $3,
  ativo = $4,
  "updatedAt" = now()
WHERE tipo = $1;

-- name: ObterAlertas :many
SELECT
  a.id, a."dispositivoId", d.nome AS "dispositivoNome", a.tipo, a.alvo,
  a.valor, a."iniciadoEm", a."resolvidoEm"
FROM alerta a
JOIN dispositivo d ON d.id = a."dispositivoId"
WHERE NOT sqlc.arg(somente_ativos)::boolean OR a."resolvidoEm" IS NULL
ORDER BY a."iniciadoEm" DESC
LIMIT 200;

-- Usadas pelo avaliador (src/alerta)

-- name: ObterEstadoDispositivos :many
SELECT
  id, nome, discos, pessoal,
  ("ultimoContato" > now() - make_interval(mins => sqlc.arg(minutos_offline)::integer))::boolean AS online
FROM dispositivo;

-- Menor uso na janela: acima do limite em todas as coletas = alerta
-- name: ObterMinimosRecentes :many
SELECT
  "dispositivoId",
  count(*)::integer AS amostras,
  min("cpuUso")::double precision AS "cpuMinimo",
  coalesce(min("memoriaUsada"::double precision * 100 / nullif("memoriaTotal", 0)), 0)::double precision AS "memoriaMinima",
  -- 0 = sem sensor na janela (min ignora os nulos)
  coalesce(min("temperaturaCpu"), 0)::double precision AS "temperaturaMinima"
FROM metrica
WHERE "coletadoEm" > now() - make_interval(mins => sqlc.arg(minutos)::integer)
GROUP BY "dispositivoId";

-- name: ObterAlertasAbertos :many
SELECT a.id, a."dispositivoId", d.nome AS "dispositivoNome", d.pessoal, a.tipo, a.alvo
FROM alerta a
JOIN dispositivo d ON d.id = a."dispositivoId"
WHERE a."resolvidoEm" IS NULL;

-- 0 linhas = já existia um alerta aberto igual
-- name: AbrirAlerta :execrows
INSERT INTO alerta ("dispositivoId", tipo, alvo, valor)
VALUES ($1, $2, $3, $4)
ON CONFLICT ("dispositivoId", tipo, alvo) WHERE "resolvidoEm" IS NULL DO NOTHING;

-- name: ResolverAlerta :exec
UPDATE alerta SET "resolvidoEm" = now() WHERE id = $1 AND "resolvidoEm" IS NULL;
