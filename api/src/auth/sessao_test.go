package auth

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"net/url"
	"testing"
)

func assinar(token, segredo string) string {
	mac := hmac.New(sha256.New, []byte(segredo))
	mac.Write([]byte(token))
	return base64.StdEncoding.EncodeToString(mac.Sum(nil))
}

// mesmo formato do better-auth: encodeURIComponent("token.assinatura")
func cookie(nome, token, assinatura string) string {
	return nome + "=" + url.QueryEscape(token+"."+assinatura)
}

func TestTokenDaSessao(t *testing.T) {
	const segredo = "segredo-de-teste"
	assinatura := assinar("abc123", segredo)

	casos := []struct {
		nome     string
		cabecalho string
		esperado string
		valido   bool
	}{
		{"cookie http", cookie("better-auth.session_token", "abc123", assinatura), "abc123", true},
		{"cookie https", "outro=1; " + cookie("__Secure-better-auth.session_token", "abc123", assinatura), "abc123", true},
		{"segredo diferente", cookie("better-auth.session_token", "abc123", assinar("abc123", "outro")), "", false},
		{"token adulterado", cookie("better-auth.session_token", "xyz789", assinatura), "", false},
		{"sem assinatura", "better-auth.session_token=abc123", "", false},
		{"sem cookie", "", "", false},
	}

	for _, c := range casos {
		token, valido := TokenDaSessao(c.cabecalho, segredo)
		if valido != c.valido || token != c.esperado {
			t.Errorf("%s: obteve (%q, %v), esperado (%q, %v)", c.nome, token, valido, c.esperado, c.valido)
		}
	}
}
