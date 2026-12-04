package agente

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"strconv"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"
)

// validade do token que vai no comando de instalação: vazar do histórico do
// shell depois disso não cadastra nada
const validadeTokenCadastro = time.Hour

// gerarTokenCadastro devolve "expiraUnix.hmac": o AGENT_ENROLL_TOKEN só assina,
// nunca sai da api
func gerarTokenCadastro(segredo string, agora time.Time) string {
	expira := strconv.FormatInt(agora.Add(validadeTokenCadastro).Unix(), 10)
	return expira + "." + assinarExpiracao(segredo, expira)
}

func tokenCadastroValido(token, segredo string, agora time.Time) bool {
	expira, assinatura, ok := strings.Cut(token, ".")
	if !ok {
		return false
	}
	segundos, err := strconv.ParseInt(expira, 10, 64)
	if err != nil || agora.Unix() > segundos {
		return false
	}
	// comparação em tempo constante: não revela quantos caracteres acertou
	return hmac.Equal([]byte(assinatura), []byte(assinarExpiracao(segredo, expira)))
}

func assinarExpiracao(segredo, expira string) string {
	mac := hmac.New(sha256.New, []byte(segredo))
	mac.Write([]byte("cadastro-agente:" + expira))
	return hex.EncodeToString(mac.Sum(nil))
}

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
