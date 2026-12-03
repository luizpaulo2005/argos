package evento

import (
	"context"
	"fmt"
	"log"
	"strings"

	"argos/src/db"
)

// Tipos de evento (os mesmos do CHECK da tabela evento)
const (
	Cadastrado = "dispositivo-cadastrado"
	Removido   = "dispositivo-removido"
	Comando    = "comando-enviado"
	Atualizado = "agente-atualizado"
)

// Registrar grava o evento no histórico. Falha só vai para o log: a ação
// principal (cadastro, remoção, comando) já aconteceu
func Registrar(ctx context.Context, tipo string, dispositivoID *string, dispositivoNome string, usuario *string, detalhe string) {
	err := db.Q.RegistrarEvento(ctx, db.RegistrarEventoParams{
		Tipo:            tipo,
		DispositivoId:   dispositivoID,
		DispositivoNome: dispositivoNome,
		UsuarioNome:     usuario,
		Detalhe:         detalhe,
	})
	if err != nil {
		log.Printf("falha ao registrar evento %s: %v", tipo, err)
	}
}

// Pendentes devolve as mensagens dos eventos ainda não enviados ao Telegram e
// os marca como notificados (tipo desligado nas regras é marcado sem mensagem)
func Pendentes(ctx context.Context) ([]string, error) {
	eventos, err := db.Q.ObterEventosNaoNotificados(ctx)
	if err != nil || len(eventos) == 0 {
		return nil, err
	}

	regras, err := db.Q.ObterRegrasEvento(ctx)
	if err != nil {
		return nil, err
	}
	ativos := map[string]bool{}
	for _, regra := range regras {
		ativos[regra.Tipo] = regra.Ativo
	}

	ids := make([]string, 0, len(eventos))
	for _, evento := range eventos {
		ids = append(ids, evento.ID)
	}
	if err := db.Q.MarcarEventosNotificados(ctx, ids); err != nil {
		return nil, err
	}
	return mensagens(eventos, ativos), nil
}

var acoesComando = map[string]string{
	"desligar":         "⏻ %s desligou %s",
	"reiniciar":        "🔁 %s reiniciou %s",
	"atualizar":        "⬆️ %s pediu a atualização de %s",
	"reiniciar-agente": "♻️ %s reiniciou o agente de %s",
}

// limite de nomes listados no resumo de agentes atualizados
const nomesNoResumo = 10

func mensagens(eventos []db.ObterEventosNaoNotificadosRow, ativos map[string]bool) []string {
	var lista []string
	// agentes atualizados viram uma linha por versão, não uma por máquina
	atualizados := map[string][]string{}
	var versoes []string

	for _, evento := range eventos {
		if !ativos[evento.Tipo] {
			continue
		}
		quem := "Alguém"
		if evento.UsuarioNome != nil && *evento.UsuarioNome != "" {
			quem = *evento.UsuarioNome
		}

		switch evento.Tipo {
		case Cadastrado:
			linha := "🆕 Novo dispositivo cadastrado: " + evento.DispositivoNome
			if evento.Detalhe != "" {
				linha += " (" + evento.Detalhe + ")"
			}
			lista = append(lista, linha)
		case Removido:
			lista = append(lista, fmt.Sprintf("🗑️ %s removeu %s", quem, evento.DispositivoNome))
		case Comando:
			formato, ok := acoesComando[evento.Detalhe]
			if !ok {
				formato = "%s enviou um comando para %s"
			}
			lista = append(lista, fmt.Sprintf(formato, quem, evento.DispositivoNome))
		case Atualizado:
			_, versao, _ := strings.Cut(evento.Detalhe, " → ")
			if _, existe := atualizados[versao]; !existe {
				versoes = append(versoes, versao)
			}
			atualizados[versao] = append(atualizados[versao], evento.DispositivoNome)
		}
	}

	for _, versao := range versoes {
		nomes := atualizados[versao]
		if len(nomes) == 1 {
			lista = append(lista, fmt.Sprintf("⬆️ %s: agente atualizado para %s", nomes[0], versao))
			continue
		}
		listados := strings.Join(nomes[:min(len(nomes), nomesNoResumo)], ", ")
		if len(nomes) > nomesNoResumo {
			listados += "…"
		}
		lista = append(lista, fmt.Sprintf("⬆️ %d agentes atualizados para %s: %s", len(nomes), versao, listados))
	}
	return lista
}
