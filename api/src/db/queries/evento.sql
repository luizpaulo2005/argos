-- name: RegistrarEvento :exec
INSERT INTO evento (tipo, "dispositivoId", "dispositivoNome", "usuarioNome", detalhe)
VALUES ($1, $2, $3, $4, $5);

-- name: ObterEventos :many
SELECT id, tipo, "dispositivoId", "dispositivoNome", "usuarioNome", detalhe, "createdAt"
FROM evento
ORDER BY "createdAt" DESC
LIMIT 200;

-- Usadas pelo avaliador (src/alerta), que envia os eventos ao Telegram

-- name: ObterEventosNaoNotificados :many
SELECT id, tipo, "dispositivoNome", "usuarioNome", detalhe
FROM evento
WHERE "notificadoEm" IS NULL
ORDER BY "createdAt";

-- name: MarcarEventosNotificados :exec
UPDATE evento SET "notificadoEm" = now() WHERE id = ANY(sqlc.arg(ids)::uuid[]);

-- name: ObterRegrasEvento :many
SELECT tipo, ativo, "updatedAt"
FROM "regraEvento"
ORDER BY array_position(
  ARRAY['dispositivo-cadastrado', 'dispositivo-removido', 'comando-enviado', 'agente-atualizado'],
  tipo
);

-- name: AtualizarRegraEvento :execrows
UPDATE "regraEvento" SET ativo = $2, "updatedAt" = now() WHERE tipo = $1;
