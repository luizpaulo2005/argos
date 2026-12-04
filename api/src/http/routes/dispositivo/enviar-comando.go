package dispositivo

import (
	"context"
	"errors"
	"net/http"
	"strconv"
	"strings"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"argos/src/db"
	"argos/src/evento"
	"argos/src/http/middlewares"
)

// primeira versão do agente que executa comandos
const versaoComandos = "0.5.0"

// versão mínima do agente para cada comando (o web repete em comandos.tsx)
var versaoMinima = map[string]string{
	"desligar":         versaoComandos,
	"reiniciar":        versaoComandos,
	"atualizar":        versaoComandos,
	"reiniciar-agente": "0.6.0",
}

type enviarComandoInput struct {
	ID   string `path:"id" format:"uuid"`
	Body struct {
		Tipo string `json:"tipo" enum:"desligar,reiniciar,atualizar,reiniciar-agente"`
	}
}

func enviarComando(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID:   "enviar-comando",
		Method:        http.MethodPost,
		Path:          "/dispositivo/{id}/comando",
		Tags:          []string{"dispositivo"},
		Summary:       "Enviar comando",
		Description:   "O agente recebe na próxima coleta (até 30s). Desligar/reiniciar dão 1 minuto de aviso; atualizar busca o binário novo na hora; reiniciar-agente reinicia só o serviço",
		DefaultStatus: http.StatusNoContent,
		Middlewares:   huma.Middlewares{middlewares.Auth(api), middlewares.Admin(api)},
	}, func(ctx context.Context, input *enviarComandoInput) (*struct{}, error) {
		dispositivo, err := db.Q.ObterDispositivo(ctx, input.ID)
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, huma.Error404NotFound("Dispositivo não encontrado.")
		}
		if err != nil {
			return nil, err
		}

		// comando para offline expiraria em 5 min sem ninguém buscar
		if !dispositivo.Online {
			return nil, huma.Error400BadRequest("O dispositivo está offline.")
		}
		if !versaoAtende(dispositivo.VersaoAgente, versaoMinima[input.Body.Tipo]) {
			return nil, huma.Error400BadRequest("Agente " + dispositivo.VersaoAgente + " não executa este comando; aguarde a atualização automática (até 1h).")
		}

		// aparelho pessoal: o painel não desliga nem reinicia a máquina de alguém
		tipo := input.Body.Tipo
		if dispositivo.Pessoal && (tipo == "desligar" || tipo == "reiniciar") {
			return nil, huma.Error400BadRequest("Dispositivo pessoal: desligar e reiniciar ficam bloqueados.")
		}

		usuario := middlewares.Usuario(ctx)
		err = db.Q.CriarComando(ctx, db.CriarComandoParams{
			DispositivoId: input.ID,
			Tipo:          input.Body.Tipo,
			SolicitadoPor: &usuario.ID,
		})
		if err != nil {
			return nil, err
		}

		evento.Registrar(ctx, evento.Comando, &input.ID, dispositivo.Nome, &usuario.Nome, input.Body.Tipo)
		return nil, nil
	})
}

// versaoAtende compara versões "x.y.z" número a número ("0.10.0" >= "0.5.0")
func versaoAtende(versao, minima string) bool {
	partes, partesMinima := strings.Split(versao, "."), strings.Split(minima, ".")
	for i := range partesMinima {
		numero, numeroMinimo := 0, 0
		if i < len(partes) {
			numero, _ = strconv.Atoi(partes[i])
		}
		numeroMinimo, _ = strconv.Atoi(partesMinima[i])
		if numero != numeroMinimo {
			return numero > numeroMinimo
		}
	}
	return true
}
