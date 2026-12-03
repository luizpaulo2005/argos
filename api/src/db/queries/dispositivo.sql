-- name: CriarDispositivo :one
INSERT INTO dispositivo (
  nome, hostname, ip, sistema, plataforma, "versaoSistema", kernel,
  arquitetura, "versaoAgente", "tokenHash"
) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
RETURNING id;

-- Chamado a cada coleta: renova o último contato e guarda o retrato mais recente
-- name: AtualizarDispositivo :one
UPDATE dispositivo SET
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
  "ultimoContato" = now(),
  "updatedAt" = now()
WHERE "tokenHash" = $1
RETURNING id;

-- name: ObterDispositivos :many
SELECT
  id, nome, hostname, ip, sistema, plataforma, "versaoAgente", "cpuUso",
  "memoriaUsada", "memoriaTotal", "temperaturaCpu", "ultimoContato",
  ("ultimoContato" > now() - interval '90 seconds')::boolean AS online
FROM dispositivo
ORDER BY nome;

-- name: ObterDispositivo :one
SELECT
  id, nome, hostname, ip, sistema, plataforma, "versaoSistema", kernel,
  arquitetura, "versaoAgente", "cpuUso", "memoriaUsada", "memoriaTotal",
  "temperaturaCpu", uptime, discos, inventario, "inventarioEm", "ultimoContato", "createdAt",
  ("ultimoContato" > now() - interval '90 seconds')::boolean AS online
FROM dispositivo
WHERE id = $1;

-- name: AtualizarInventario :execrows
UPDATE dispositivo SET
  inventario = $2,
  "inventarioEm" = now(),
  "updatedAt" = now()
WHERE "tokenHash" = $1;

-- name: RemoverDispositivo :execrows
DELETE FROM dispositivo WHERE id = $1;

-- nome amigável dado no painel (ex: "PC do João"); o hostname segue vindo do agente
-- name: RenomearDispositivo :execrows
UPDATE dispositivo SET nome = $2, "updatedAt" = now() WHERE id = $1;
