package main

import (
	"crypto/ed25519"
	_ "embed"
	"encoding/base64"
	"errors"
	"strings"
)

// chave pública gerada por `go run ./cmd/assinar chave`. Sem o arquivo o
// agente nem compila: binário que não confere assinatura nunca vai para o parque
//
//go:embed assinatura.pub
var chavePublica string

// verificarAssinatura confere a assinatura ed25519 (base64) do sha256 do binário
// baixado: só a chave privada, fora da api, consegue gerar uma válida
func verificarAssinatura(hash []byte, assinaturaBase64 string) error {
	publica, err := base64.StdEncoding.DecodeString(strings.TrimSpace(chavePublica))
	if err != nil || len(publica) != ed25519.PublicKeySize {
		return errors.New("chave pública do agente inválida")
	}
	if assinaturaBase64 == "" {
		return errors.New("a api não enviou a assinatura do binário (rode o cmd/assinar no deploy)")
	}
	assinatura, err := base64.StdEncoding.DecodeString(assinaturaBase64)
	if err != nil || !ed25519.Verify(publica, hash, assinatura) {
		return errors.New("assinatura do binário inválida")
	}
	return nil
}
