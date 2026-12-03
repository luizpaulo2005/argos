package agente

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"argos/src/coleta"
	"argos/src/db"
	"argos/src/evento"
	"argos/src/lib"
)

type cadastrarAgenteInput struct {
	Body struct {
		TokenCadastro string         `json:"tokenCadastro" doc:"AGENT_ENROLL_TOKEN da api"`
		Sistema       coleta.Sistema `json:"sistema"`
	}
}

type cadastrarAgenteOutput struct {
	Body struct {
		Token string `json:"token" doc:"Token exclusivo do dispositivo, enviado em cada coleta"`
	}
}

func cadastrarAgente(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID:   "cadastrar-agente",
		Method:        http.MethodPost,
		Path:          "/agente/cadastro",
		Tags:          []string{"agente"},
		Summary:       "Cadastrar agente",
		Description:   "Troca o token de cadastro por um token exclusivo do dispositivo",
		DefaultStatus: http.StatusCreated,
	}, func(ctx context.Context, input *cadastrarAgenteInput) (*cadastrarAgenteOutput, error) {
		// comparação em tempo constante: não revela quantos caracteres acertou
		if subtle.ConstantTimeCompare([]byte(input.Body.TokenCadastro), []byte(lib.Env.AgentEnrollToken)) != 1 {
			return nil, huma.Error401Unauthorized("Token de cadastro inválido.")
		}

		token := rand.Text()
		sistema := input.Body.Sistema

		id, err := db.Q.CriarDispositivo(ctx, db.CriarDispositivoParams{
			Nome:          sistema.Hostname,
			Hostname:      sistema.Hostname,
			Ip:            sistema.IP,
			Sistema:       sistema.Sistema,
			Plataforma:    sistema.Plataforma,
			VersaoSistema: sistema.VersaoSistema,
			Kernel:        sistema.Kernel,
			Arquitetura:   sistema.Arquitetura,
			VersaoAgente:  sistema.VersaoAgente,
			TokenHash:     hashToken(token),
		})
		if err != nil {
			return nil, err
		}
		evento.Registrar(ctx, evento.Cadastrado, &id, sistema.Hostname, nil, sistema.Plataforma+" · "+sistema.IP)

		resposta := &cadastrarAgenteOutput{}
		resposta.Body.Token = token
		return resposta, nil
	})
}
