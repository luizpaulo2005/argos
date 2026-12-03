package dispositivo

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"argos/src/db"
	"argos/src/http/middlewares"
)

// período em segundos; cada ponto do gráfico é a média de periodo/120 segundos
var periodos = map[string]float64{
	"1h":  3600,
	"6h":  6 * 3600,
	"24h": 24 * 3600,
	"7d":  7 * 24 * 3600,
	"30d": 30 * 24 * 3600,
}

const pontosNoGrafico = 120

type obterMetricasDispositivoInput struct {
	ID      string `path:"id" format:"uuid"`
	Periodo string `query:"periodo" enum:"1h,6h,24h,7d,30d" default:"1h"`
}

type obterMetricasDispositivoOutput struct {
	Body []db.ObterMetricasRow
}

func obterMetricasDispositivo(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "obter-metricas-dispositivo",
		Method:      http.MethodGet,
		Path:        "/dispositivo/{id}/metricas",
		Tags:        []string{"dispositivo"},
		Summary:     "Obter métricas do dispositivo",
		Description: "Série de CPU, memória, swap e rede no período, em ~120 pontos",
		Middlewares: huma.Middlewares{middlewares.Auth(api)},
	}, func(ctx context.Context, input *obterMetricasDispositivoInput) (*obterMetricasDispositivoOutput, error) {
		periodo := periodos[input.Periodo]

		// o agente coleta a cada 30s: faixa menor que isso só geraria buracos
		intervalo := max(periodo/pontosNoGrafico, 30)

		metricas, err := db.Q.ObterMetricas(ctx, db.ObterMetricasParams{
			DispositivoID:     input.ID,
			IntervaloSegundos: intervalo,
			PeriodoSegundos:   periodo,
		})
		if err != nil {
			return nil, err
		}
		return &obterMetricasDispositivoOutput{Body: metricas}, nil
	})
}
