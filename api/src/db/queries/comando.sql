-- name: CriarComando :exec
INSERT INTO comando ("dispositivoId", tipo, "solicitadoPor") VALUES ($1, $2, $3);

-- Entrega o comando pendente mais antigo (até 5 min) e marca como enviado.
-- SKIP LOCKED: duas coletas simultâneas não pegam o mesmo comando
-- name: RetirarComando :one
UPDATE comando SET status = 'enviado', "enviadoEm" = now()
WHERE id = (
  SELECT c.id FROM comando c
  WHERE c."dispositivoId" = $1
    AND c.status = 'pendente'
    AND c."createdAt" > now() - interval '5 minutes'
    AND (c.tipo NOT IN ('desligar', 'reiniciar') OR NOT EXISTS (
      SELECT 1 FROM dispositivo d WHERE d.id = c."dispositivoId" AND d.pessoal
    ))
  ORDER BY c."createdAt"
  LIMIT 1
  FOR UPDATE SKIP LOCKED
)
RETURNING id, tipo;
