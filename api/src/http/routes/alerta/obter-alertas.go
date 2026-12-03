package alerta

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"argos/src/db"
	"argos/src/http/middlewares"
)

type obterAlertasInput struct {
	SomenteAtivos bool `query:"somenteAtivos" doc:"Só os alertas ainda não resolvidos"`
}

type obterAlertasOutput struct {
	Body []db.ObterAlertasRow
}

func obterAlertas(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "obter-alertas",
		Method:      http.MethodGet,
		Path:        "/alerta",
		Tags:        []string{"alerta"},
		Summary:     "Obter alertas",
		Description: "Os 200 alertas mais recentes; resolvidoEm nulo = ainda ativo",
		Middlewares: huma.Middlewares{middlewares.Auth(api)},
	}, func(ctx context.Context, input *obterAlertasInput) (*obterAlertasOutput, error) {
		alertas, err := db.Q.ObterAlertas(ctx, input.SomenteAtivos)
		if err != nil {
			return nil, err
		}
		return &obterAlertasOutput{Body: alertas}, nil
	})
}
