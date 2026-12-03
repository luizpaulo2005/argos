package dispositivo

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"argos/src/db"
	"argos/src/http/middlewares"
)

type obterDispositivosOutput struct {
	Body []db.ObterDispositivosRow
}

func obterDispositivos(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "obter-dispositivos",
		Method:      http.MethodGet,
		Path:        "/dispositivo",
		Tags:        []string{"dispositivo"},
		Summary:     "Obter dispositivos",
		Description: "Lista os dispositivos com status e último uso de CPU e memória",
		Middlewares: huma.Middlewares{middlewares.Auth(api)},
	}, func(ctx context.Context, _ *struct{}) (*obterDispositivosOutput, error) {
		dispositivos, err := db.Q.ObterDispositivos(ctx)
		if err != nil {
			return nil, err
		}
		return &obterDispositivosOutput{Body: dispositivos}, nil
	})
}
