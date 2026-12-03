package auth

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"net/http"
	"net/url"
	"strings"
)

// HTTPS usa o prefixo __Secure- (useSecureCookies do better-auth)
var nomesCookie = []string{
	"__Secure-better-auth.session_token",
	"better-auth.session_token",
}

// TokenDaSessao extrai o token do cookie de sessão do better-auth e confere a
// assinatura (HMAC-SHA256 com o BETTER_AUTH_SECRET), como o getSession faz.
// O token ainda precisa existir na tabela session.
func TokenDaSessao(cabecalhoCookie, segredo string) (string, bool) {
	cookies, _ := http.ParseCookie(cabecalhoCookie)

	for _, nome := range nomesCookie {
		for _, cookie := range cookies {
			if cookie.Name == nome {
				return verificar(cookie.Value, segredo)
			}
		}
	}
	return "", false
}

// O valor é "token.assinatura", gravado com encodeURIComponent
func verificar(valor, segredo string) (string, bool) {
	valor, err := url.PathUnescape(valor)
	if err != nil {
		return "", false
	}

	i := strings.LastIndexByte(valor, '.')
	if i <= 0 {
		return "", false
	}
	token, assinatura := valor[:i], valor[i+1:]

	mac := hmac.New(sha256.New, []byte(segredo))
	mac.Write([]byte(token))
	soma := mac.Sum(nil)

	// base64 padrão é o formato do cookie; base64url aceito por garantia
	for _, codificacao := range []*base64.Encoding{base64.StdEncoding, base64.RawURLEncoding} {
		if hmac.Equal([]byte(assinatura), []byte(codificacao.EncodeToString(soma))) {
			return token, true
		}
	}
	return "", false
}
