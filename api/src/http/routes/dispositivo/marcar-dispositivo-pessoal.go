package dispositivo

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"argos/src/db"
	"argos/src/http/middlewares"
)

type marcarDispositivoPessoalInput struct {
	ID   string `path:"id" format:"uuid"`
	Body struct {
		Pessoal bool `json:"pessoal" doc:"Aparelho pessoal: sem desligar/reiniciar e sem alerta de offline"`
	}
}

func marcarDispositivoPessoal(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID:   "marcar-dispositivo-pessoal",
		Method:        http.MethodPut,
		Path:          "/dispositivo/{id}/pessoal",
		Tags:          []string{"dispositivo"},
		Summary:       "Marcar dispositivo como pessoal",
		DefaultStatus: http.StatusNoContent,
		Middlewares:   huma.Middlewares{middlewares.Auth(api), middlewares.Admin(api)},
	}, func(ctx context.Context, input *marcarDispositivoPessoalInput) (*struct{}, error) {
		atualizados, err := db.Q.MarcarDispositivoPessoal(ctx, db.MarcarDispositivoPessoalParams{
			ID:      input.ID,
			Pessoal: input.Body.Pessoal,
		})
		if err != nil {
			return nil, err
		}
		if atualizados == 0 {
			return nil, huma.Error404NotFound("Dispositivo não encontrado.")
		}
		return nil, nil
	})
}
