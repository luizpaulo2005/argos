package alerta

import (
	"strings"
	"testing"
)

func TestJanelaCompleta(t *testing.T) {
	casos := []struct {
		amostras, minutos int32
		esperado          bool
	}{
		{1, 0, true},
		{0, 0, false},
		{9, 5, true},  // 10 esperadas, tolera 1 falha
		{8, 5, false}, // agente ligou há pouco
	}
	for _, caso := range casos {
		if obtido := janelaCompleta(caso.amostras, caso.minutos); obtido != caso.esperado {
			t.Errorf("janelaCompleta(%d, %d) = %v", caso.amostras, caso.minutos, obtido)
		}
	}
}

func TestMensagem(t *testing.T) {
	casos := [][2]string{
		{mensagem("srv", "offline", "", 0, true), "🔴 srv está offline"},
		{mensagem("srv", "offline", "", 0, false), "✅ srv voltou a ficar online"},
		{mensagem("srv", "cpu", "", 95.4, true), "🔴 srv: CPU em 95%"},
		{mensagem("srv", "disco", "C:", 91, true), "🔴 srv: Disco C: em 91%"},
		{mensagem("srv", "memoria", "", 0, false), "✅ srv: Memória voltou ao normal"},
		{mensagem("srv", "temperatura", "", 88.4, true), "🔴 srv: Temperatura da CPU em 88 °C"},
	}
	for _, caso := range casos {
		if caso[0] != caso[1] {
			t.Errorf("obteve %q, esperado %q", caso[0], caso[1])
		}
	}
}

func TestResumir(t *testing.T) {
	linha := strings.Repeat("x", 1500)
	texto := resumir([]string{linha, linha, linha, linha})
	if !strings.HasSuffix(texto, "… e mais 2 no painel") {
		t.Errorf("deveria cortar e avisar o restante, obteve fim %q", texto[len(texto)-30:])
	}
	if resumir([]string{"a", "b"}) != "a\nb" {
		t.Error("mensagens curtas deveriam ir inteiras, uma por linha")
	}
}
