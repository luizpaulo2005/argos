package agente

import (
	"crypto/sha256"
	"encoding/hex"
	"strings"

	"github.com/danielgtaylor/huma/v2"
)

// No banco fica só o hash: vazar a tabela não permite se passar por um agente
func hashToken(token string) string {
	soma := sha256.Sum256([]byte(token))
	return hex.EncodeToString(soma[:])
}

// hashDoCabecalho tira o token de "Bearer <token>" e devolve o hash para a consulta
func hashDoCabecalho(authorization string) (string, error) {
	token, ok := strings.CutPrefix(authorization, "Bearer ")
	if !ok || token == "" {
		return "", huma.Error401Unauthorized("Token do agente ausente.")
	}
	return hashToken(token), nil
}
