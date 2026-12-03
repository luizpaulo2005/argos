package evento

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"argos/src/db"
	"argos/src/http/middlewares"
)

type obterRegrasEventoOutput struct {
	Body []db.RegraEvento
}

func obterRegrasEvento(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "obter-regras-evento",
		Method:      http.MethodGet,
		Path:        "/evento/regra",
		Tags:        []string{"evento"},
		Summary:     "Obter regras de evento",
		Description: "Quais tipos de evento são avisados no Telegram (o histórico grava todos)",
		Middlewares: huma.Middlewares{middlewares.Auth(api)},
	}, func(ctx context.Context, _ *struct{}) (*obterRegrasEventoOutput, error) {
		regras, err := db.Q.ObterRegrasEvento(ctx)
		if err != nil {
			return nil, err
		}
		return &obterRegrasEventoOutput{Body: regras}, nil
	})
}
