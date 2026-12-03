package agente

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"argos/src/coleta"
	"argos/src/db"
)

type enviarInventarioInput struct {
	Authorization string `header:"Authorization" required:"true" doc:"Bearer <token do agente>"`
	Body          coleta.Inventario
}

func enviarInventario(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID:   "enviar-inventario",
		Method:        http.MethodPost,
		Path:          "/agente/inventario",
		Tags:          []string{"agente"},
		Summary:       "Enviar inventário",
		Description:   "Recebe o hardware do dispositivo (ao iniciar o agente e a cada 6h)",
		DefaultStatus: http.StatusNoContent,
	}, func(ctx context.Context, input *enviarInventarioInput) (*struct{}, error) {
		tokenHash, err := hashDoCabecalho(input.Authorization)
		if err != nil {
			return nil, err
		}

		atualizados, err := db.Q.AtualizarInventario(ctx, db.AtualizarInventarioParams{
			TokenHash:  tokenHash,
			Inventario: &input.Body,
		})
		if err != nil {
			return nil, err
		}
		if atualizados == 0 {
			return nil, huma.Error401Unauthorized("Token do agente inválido.")
		}
		return nil, nil
	})
}
