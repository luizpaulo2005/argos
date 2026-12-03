-- name: ObterSessao :one
SELECT "userId" FROM session
WHERE token = $1 AND "expiresAt" > now();
