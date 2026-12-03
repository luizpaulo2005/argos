package evento

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"argos/src/db"
	"argos/src/http/middlewares"
)

type obterEventosOutput struct {
	Body []db.ObterEventosRow
}

func obterEventos(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "obter-eventos",
		Method:      http.MethodGet,
		Path:        "/evento",
		Tags:        []string{"evento"},
		Summary:     "Obter eventos",
		Description: "Os 200 eventos mais recentes: cadastros, remoções, comandos e atualizações de agente",
		Middlewares: huma.Middlewares{middlewares.Auth(api)},
	}, func(ctx context.Context, _ *struct{}) (*obterEventosOutput, error) {
		eventos, err := db.Q.ObterEventos(ctx)
		if err != nil {
			return nil, err
		}
		return &obterEventosOutput{Body: eventos}, nil
	})
}
