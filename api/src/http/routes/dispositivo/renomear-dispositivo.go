package dispositivo

import (
	"context"
	"net/http"
	"strings"

	"github.com/danielgtaylor/huma/v2"

	"argos/src/db"
	"argos/src/http/middlewares"
)

type renomearDispositivoInput struct {
	ID   string `path:"id" format:"uuid"`
	Body struct {
		Nome string `json:"nome" minLength:"1" maxLength:"100"`
	}
}

func renomearDispositivo(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID:   "renomear-dispositivo",
		Method:        http.MethodPatch,
		Path:          "/dispositivo/{id}",
		Tags:          []string{"dispositivo"},
		Summary:       "Renomear dispositivo",
		Description:   "Define um nome amigável; o hostname continua o que o agente informa",
		DefaultStatus: http.StatusNoContent,
		Middlewares:   huma.Middlewares{middlewares.Auth(api), middlewares.Admin(api)},
	}, func(ctx context.Context, input *renomearDispositivoInput) (*struct{}, error) {
		nome := strings.TrimSpace(input.Body.Nome)
		if nome == "" {
			return nil, huma.Error400BadRequest("Informe um nome.")
		}

		atualizados, err := db.Q.RenomearDispositivo(ctx, db.RenomearDispositivoParams{ID: input.ID, Nome: nome})
		if err != nil {
			return nil, err
		}
		if atualizados == 0 {
			return nil, huma.Error404NotFound("Dispositivo não encontrado.")
		}
		return nil, nil
	})
}
