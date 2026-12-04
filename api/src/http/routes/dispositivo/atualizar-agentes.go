package dispositivo

import (
	"context"
	"fmt"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"argos/src/db"
	"argos/src/evento"
	"argos/src/http/middlewares"
)

type atualizarAgentesOutput struct {
	Body struct {
		Enviados  int `json:"enviados" doc:"Dispositivos online que vão conferir a atualização agora"`
		Ignorados int `json:"ignorados" doc:"Offline ou agente anterior à 0.5.0 (atualizam sozinhos em até 1h)"`
	}
}

func atualizarAgentes(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "atualizar-agentes",
		Method:      http.MethodPost,
		Path:        "/dispositivo/atualizar-agentes",
		Tags:        []string{"dispositivo"},
		Summary:     "Atualizar agentes",
		Description: "Manda todos os agentes online conferirem a atualização agora; quem já tem o binário atual não baixa nada",
		Middlewares: huma.Middlewares{middlewares.Auth(api), middlewares.Admin(api)},
	}, func(ctx context.Context, _ *struct{}) (*atualizarAgentesOutput, error) {
		dispositivos, err := db.Q.ObterDispositivos(ctx)
		if err != nil {
			return nil, err
		}

		usuario := middlewares.Usuario(ctx)
		resposta := &atualizarAgentesOutput{}
		for _, dispositivo := range dispositivos {
			if !dispositivo.Online || !versaoAtende(dispositivo.VersaoAgente, versaoComandos) {
				resposta.Body.Ignorados++
				continue
			}
			err := db.Q.CriarComando(ctx, db.CriarComandoParams{
				DispositivoId: dispositivo.ID,
				Tipo:          "atualizar",
				SolicitadoPor: &usuario.ID,
			})
			if err != nil {
				return nil, err
			}
			resposta.Body.Enviados++
		}

		// um evento só para o lote, não um por máquina
		if resposta.Body.Enviados > 0 {
			alvo := fmt.Sprintf("%d agente(s)", resposta.Body.Enviados)
			evento.Registrar(ctx, evento.Comando, nil, alvo, &usuario.Nome, "atualizar")
		}
		return resposta, nil
	})
}
