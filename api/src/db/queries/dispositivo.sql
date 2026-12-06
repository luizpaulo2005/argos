-- name: CriarDispositivo :one
INSERT INTO dispositivo (
  nome, hostname, ip, sistema, plataforma, "versaoSistema", kernel,
  arquitetura, "versaoAgente", "tokenHash"
) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
RETURNING id;

-- Chamado a cada coleta: renova o último contato e guarda o retrato mais recente
-- versaoAnterior: o CTE lê antes do UPDATE, para detectar agente atualizado
-- name: AtualizarDispositivo :one
WITH anterior AS (
  SELECT atual.id, atual."versaoAgente" FROM dispositivo atual
  WHERE atual."tokenHash" = $1
  FOR UPDATE
)
UPDATE dispositivo d SET
  hostname = $2,
  ip = $3,
  sistema = $4,
  plataforma = $5,
  "versaoSistema" = $6,
  kernel = $7,
  arquitetura = $8,
  "versaoAgente" = $9,
  "cpuUso" = $10,
  "memoriaUsada" = $11,
  "memoriaTotal" = $12,
  uptime = $13,
  discos = $14,
  "temperaturaCpu" = $15,
  temperaturas = $16,
  bateria = $17,
  "ultimoContato" = now(),
  "updatedAt" = now()
FROM anterior
WHERE d.id = anterior.id
RETURNING d.id, d.nome, anterior."versaoAgente" AS "versaoAnterior";

-- name: ObterDispositivos :many-json
SELECT
  id, nome, hostname, ip, sistema, plataforma, "versaoAgente", "cpuUso",
  "memoriaUsada", "memoriaTotal", "temperaturaCpu", bateria, pessoal,
  "ultimoContato",
  ("ultimoContato" > now() - interval '90 seconds')::boolean AS online
FROM dispositivo
ORDER BY nome;

-- name: ObterDispositivo :one-json
SELECT
  id, nome, hostname, ip, sistema, plataforma, "versaoSistema", kernel,
  arquitetura, "versaoAgente", "cpuUso", "memoriaUsada", "memoriaTotal",
  "temperaturaCpu", temperaturas, bateria, pessoal, uptime, discos, inventario, "inventarioEm", "ultimoContato", "createdAt",
  ("ultimoContato" > now() - interval '90 seconds')::boolean AS online
FROM dispositivo
WHERE id = $1;

-- Protege a decisão sobre autorização e estado enquanto o comando é enfileirado.
-- name: BloquearDispositivo :one
SELECT nome, "versaoAgente", pessoal, ("ultimoContato" > now() - interval '90 seconds') AS online
FROM dispositivo WHERE id = $1 FOR UPDATE;

-- name: AtualizarInventario :execrows
UPDATE dispositivo SET
  inventario = $2,
  "inventarioEm" = now(),
  "updatedAt" = now()
WHERE "tokenHash" = $1;

-- devolve o nome para o evento de remoção
-- name: RemoverDispositivo :one
DELETE FROM dispositivo WHERE id = $1 RETURNING nome;

-- nome amigável dado no painel (ex: "PC do João"); o hostname segue vindo do agente
-- name: RenomearDispositivo :execrows
UPDATE dispositivo SET nome = $2, "updatedAt" = now() WHERE id = $1;

-- name: MarcarDispositivoPessoal :execrows
UPDATE dispositivo SET pessoal = $2, "updatedAt" = now() WHERE id = $1;
