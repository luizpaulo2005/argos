package alerta

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"argos/src/db"
	"argos/src/http/middlewares"
)

type obterRegrasAlertaOutput struct {
	Body []db.RegraAlerta
}

func obterRegrasAlerta(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "obter-regras-alerta",
		Method:      http.MethodGet,
		Path:        "/alerta/regra",
		Tags:        []string{"alerta"},
		Summary:     "Obter regras de alerta",
		Description: "Limites globais (offline, cpu, memoria, disco), valem para todos os dispositivos",
		Middlewares: huma.Middlewares{middlewares.Auth(api)},
	}, func(ctx context.Context, _ *struct{}) (*obterRegrasAlertaOutput, error) {
		regras, err := db.Q.ObterRegrasAlerta(ctx)
		if err != nil {
			return nil, err
		}
		return &obterRegrasAlertaOutput{Body: regras}, nil
	})
}
