package dispositivo

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"argos/src/db"
	"argos/src/http/middlewares"
)

type removerDispositivoInput struct {
	ID string `path:"id" format:"uuid"`
}

func removerDispositivo(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID:   "remover-dispositivo",
		Method:        http.MethodDelete,
		Path:          "/dispositivo/{id}",
		Tags:          []string{"dispositivo"},
		Summary:       "Remover dispositivo",
		Description:   "Remove o dispositivo e todas as métricas dele; o agente passa a receber 401",
		DefaultStatus: http.StatusNoContent,
		Middlewares:   huma.Middlewares{middlewares.Auth(api)},
	}, func(ctx context.Context, input *removerDispositivoInput) (*struct{}, error) {
		removidos, err := db.Q.RemoverDispositivo(ctx, input.ID)
		if err != nil {
			return nil, err
		}
		if removidos == 0 {
			return nil, huma.Error404NotFound("Dispositivo não encontrado.")
		}
		return nil, nil
	})
}
