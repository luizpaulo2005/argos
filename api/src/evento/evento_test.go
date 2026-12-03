package evento

import (
	"reflect"
	"testing"

	"argos/src/db"
)

func TestMensagens(t *testing.T) {
	luiz := "Luiz"
	eventos := []db.ObterEventosNaoNotificadosRow{
		{Tipo: Cadastrado, DispositivoNome: "notebook", Detalhe: "windows · 10.10.0.50"},
		{Tipo: Comando, DispositivoNome: "PC do João", UsuarioNome: &luiz, Detalhe: "reiniciar"},
		{Tipo: Atualizado, DispositivoNome: "Mac", Detalhe: "0.7.0 → 0.7.1"},
		{Tipo: Removido, DispositivoNome: "antigo", UsuarioNome: &luiz},
		{Tipo: Atualizado, DispositivoNome: "Servidor", Detalhe: "0.7.0 → 0.7.1"},
		{Tipo: Atualizado, DispositivoNome: "Windows", Detalhe: "0.6.0 → 0.7.0"},
		{Tipo: Comando, DispositivoNome: "3 agentes", Detalhe: "atualizar"},
	}
	todos := map[string]bool{Cadastrado: true, Removido: true, Comando: true, Atualizado: true}

	esperado := []string{
		"🆕 Novo dispositivo cadastrado: notebook (windows · 10.10.0.50)",
		"🔁 Luiz reiniciou PC do João",
		"🗑️ Luiz removeu antigo",
		"⬆️ Alguém pediu a atualização de 3 agentes",
		"⬆️ 2 agentes atualizados para 0.7.1: Mac, Servidor",
		"⬆️ Windows: agente atualizado para 0.7.0",
	}
	if obtido := mensagens(eventos, todos); !reflect.DeepEqual(obtido, esperado) {
		t.Errorf("obteve %q\nesperado %q", obtido, esperado)
	}

	// tipo desligado nas regras não gera mensagem
	soCadastro := map[string]bool{Cadastrado: true}
	if obtido := mensagens(eventos, soCadastro); len(obtido) != 1 {
		t.Errorf("só o cadastro deveria passar, obteve %q", obtido)
	}
}
