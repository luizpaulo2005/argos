-- name: ObterSessao :one
SELECT s."userId", u.name
FROM session s
JOIN "user" u ON u.id = s."userId"
WHERE s.token = $1 AND s."expiresAt" > now();
