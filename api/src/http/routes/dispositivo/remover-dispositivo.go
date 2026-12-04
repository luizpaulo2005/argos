package dispositivo

import (
	"context"
	"errors"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"argos/src/db"
	"argos/src/evento"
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
		Middlewares:   huma.Middlewares{middlewares.Auth(api), middlewares.Admin(api)},
	}, func(ctx context.Context, input *removerDispositivoInput) (*struct{}, error) {
		nome, err := db.Q.RemoverDispositivo(ctx, input.ID)
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, huma.Error404NotFound("Dispositivo não encontrado.")
		}
		if err != nil {
			return nil, err
		}

		// sem dispositivoId: o registro dele acabou de ser apagado
		usuario := middlewares.Usuario(ctx)
		evento.Registrar(ctx, evento.Removido, nil, nome, &usuario.Nome, "")
		return nil, nil
	})
}
