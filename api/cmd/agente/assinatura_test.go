package main

import (
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/base64"
	"testing"
)

func TestVerificarAssinatura(t *testing.T) {
	publica, privada, _ := ed25519.GenerateKey(nil)
	original := chavePublica
	chavePublica = base64.StdEncoding.EncodeToString(publica)
	defer func() { chavePublica = original }()

	hash := sha256.Sum256([]byte("binario"))
	assinatura := base64.StdEncoding.EncodeToString(ed25519.Sign(privada, hash[:]))

	if err := verificarAssinatura(hash[:], assinatura); err != nil {
		t.Errorf("assinatura válida recusada: %v", err)
	}
	outro := sha256.Sum256([]byte("binario trocado"))
	if verificarAssinatura(outro[:], assinatura) == nil {
		t.Error("binário trocado deveria ser recusado")
	}
	if verificarAssinatura(hash[:], "") == nil {
		t.Error("sem assinatura deveria ser recusado")
	}
	_, outraPrivada, _ := ed25519.GenerateKey(nil)
	if verificarAssinatura(hash[:], base64.StdEncoding.EncodeToString(ed25519.Sign(outraPrivada, hash[:]))) == nil {
		t.Error("assinatura de outra chave deveria ser recusada")
	}
}
