package alerta

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"argos/src/db"
	"argos/src/http/middlewares"
)

type atualizarRegraAlertaInput struct {
	Tipo string `path:"tipo" enum:"offline,cpu,memoria,disco,temperatura"`
	Body struct {
		Limite  float64 `json:"limite" minimum:"0" maximum:"150" doc:"Percentual; °C na temperatura (ignorado no offline)"`
		Minutos int32   `json:"minutos" minimum:"0" maximum:"1440" doc:"Tempo contínuo na condição (ignorado no disco)"`
		Ativo   bool    `json:"ativo"`
	}
}

func atualizarRegraAlerta(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID:   "atualizar-regra-alerta",
		Method:        http.MethodPut,
		Path:          "/alerta/regra/{tipo}",
		Tags:          []string{"alerta"},
		Summary:       "Atualizar regra de alerta",
		DefaultStatus: http.StatusNoContent,
		Middlewares:   huma.Middlewares{middlewares.Auth(api), middlewares.Admin(api)},
	}, func(ctx context.Context, input *atualizarRegraAlertaInput) (*struct{}, error) {
		if input.Tipo != "temperatura" && input.Body.Limite > 100 {
			return nil, huma.Error400BadRequest("O limite em percentual vai até 100.")
		}
		// abaixo de 1 minuto o dispositivo "cai" entre duas coletas normais
		if input.Tipo == "offline" && input.Body.Minutos < 1 {
			return nil, huma.Error400BadRequest("O alerta de offline precisa de pelo menos 1 minuto.")
		}

		atualizadas, err := db.Q.AtualizarRegraAlerta(ctx, db.AtualizarRegraAlertaParams{
			Tipo:    input.Tipo,
			Limite:  input.Body.Limite,
			Minutos: input.Body.Minutos,
			Ativo:   input.Body.Ativo,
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
