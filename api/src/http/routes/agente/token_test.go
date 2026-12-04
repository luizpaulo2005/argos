package agente

import (
	"testing"
	"time"
)

func TestTokenCadastro(t *testing.T) {
	segredo := "segredo-de-teste-com-mais-de-32-caracteres"
	agora := time.Now()
	token := gerarTokenCadastro(segredo, agora)

	if !tokenCadastroValido(token, segredo, agora.Add(59*time.Minute)) {
		t.Error("token dentro da validade deveria valer")
	}
	if tokenCadastroValido(token, segredo, agora.Add(61*time.Minute)) {
		t.Error("token expirado não deveria valer")
	}
	if tokenCadastroValido(token, "outro-segredo-com-mais-de-32-caracteres!", agora) {
		t.Error("token de outro segredo não deveria valer")
	}
	// trocar a expiração invalida a assinatura
	if tokenCadastroValido("9999999999"+token[len("9999999999"):], segredo, agora) {
		t.Error("expiração adulterada não deveria valer")
	}
	if tokenCadastroValido(segredo, segredo, agora) {
		t.Error("o AGENT_ENROLL_TOKEN puro não deveria mais cadastrar")
	}
}

func TestCadastroLiberado(t *testing.T) {
	agora := time.Now()
	for i := range cadastrosPorMinuto {
		if !cadastroLiberado(agora) {
			t.Fatalf("pedido %d deveria passar", i+1)
		}
	}
	if cadastroLiberado(agora) {
		t.Error("pedido acima do limite deveria ser barrado")
	}
	if !cadastroLiberado(agora.Add(time.Minute)) {
		t.Error("nova janela deveria liberar")
	}
}
