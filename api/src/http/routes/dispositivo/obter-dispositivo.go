package dispositivo

import (
	"context"
	"errors"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"argos/src/db"
	"argos/src/http/middlewares"
)

type obterDispositivoInput struct {
	ID string `path:"id" format:"uuid"`
}

type obterDispositivoOutput struct {
	Body db.ObterDispositivoRow
}

func obterDispositivo(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "obter-dispositivo",
		Method:      http.MethodGet,
		Path:        "/dispositivo/{id}",
		Tags:        []string{"dispositivo"},
		Summary:     "Obter dispositivo",
		Description: "Dados do dispositivo e retrato da última coleta (discos, uptime)",
		Middlewares: huma.Middlewares{middlewares.Auth(api)},
	}, func(ctx context.Context, input *obterDispositivoInput) (*obterDispositivoOutput, error) {
		dispositivo, err := db.Q.ObterDispositivo(ctx, input.ID)
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, huma.Error404NotFound("Dispositivo não encontrado.")
		}
		if err != nil {
			return nil, err
		}
		return &obterDispositivoOutput{Body: dispositivo}, nil
	})
}
