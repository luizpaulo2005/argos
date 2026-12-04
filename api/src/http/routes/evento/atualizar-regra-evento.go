package evento

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"argos/src/db"
	"argos/src/http/middlewares"
)

type atualizarRegraEventoInput struct {
	Tipo string `path:"tipo" enum:"dispositivo-cadastrado,dispositivo-removido,comando-enviado,agente-atualizado"`
	Body struct {
		Ativo bool `json:"ativo" doc:"Avisar no Telegram"`
	}
}

func atualizarRegraEvento(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID:   "atualizar-regra-evento",
		Method:        http.MethodPut,
		Path:          "/evento/regra/{tipo}",
		Tags:          []string{"evento"},
		Summary:       "Atualizar regra de evento",
		DefaultStatus: http.StatusNoContent,
		Middlewares:   huma.Middlewares{middlewares.Auth(api), middlewares.Admin(api)},
	}, func(ctx context.Context, input *atualizarRegraEventoInput) (*struct{}, error) {
		atualizadas, err := db.Q.AtualizarRegraEvento(ctx, db.AtualizarRegraEventoParams{
			Tipo:  input.Tipo,
			Ativo: input.Body.Ativo,
		})
		if err != nil {
			return nil, err
		}
		if atualizadas == 0 {
			return nil, huma.Error404NotFound("Regra não encontrada.")
		}
		return nil, nil
	})
}
