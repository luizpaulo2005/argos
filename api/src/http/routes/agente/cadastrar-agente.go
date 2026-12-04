package agente

import (
	"context"
	"crypto/rand"
	"net/http"
	"sync"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"argos/src/coleta"
	"argos/src/db"
	"argos/src/evento"
	"argos/src/lib"
)

// cadastros por minuto, somando todos os pedidos (até os com token errado)
const cadastrosPorMinuto = 30

// ponytail: limite global, não por IP (atrás do Caddy todo pedido vem de
// 127.0.0.1); por IP com X-Forwarded-For se instalações em massa esbarrarem
var limiteCadastro struct {
	sync.Mutex
	janela  time.Time
	pedidos int
}

func cadastroLiberado(agora time.Time) bool {
	limiteCadastro.Lock()
	defer limiteCadastro.Unlock()

	if agora.Sub(limiteCadastro.janela) >= time.Minute {
		limiteCadastro.janela = agora
		limiteCadastro.pedidos = 0
	}
	limiteCadastro.pedidos++
	return limiteCadastro.pedidos <= cadastrosPorMinuto
}

type cadastrarAgenteInput struct {
	Body struct {
		TokenCadastro string         `json:"tokenCadastro" maxLength:"128" doc:"Token do comando de instalação (vale 1h)"`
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
		if !cadastroLiberado(time.Now()) {
			return nil, huma.Error429TooManyRequests("Muitos cadastros em sequência; tente de novo em 1 minuto.")
		}
		// o comando de instalação traz um token que vale 1h, nunca o AGENT_ENROLL_TOKEN
		if !tokenCadastroValido(input.Body.TokenCadastro, lib.Env.AgentEnrollToken, time.Now()) {
			return nil, huma.Error401Unauthorized("Token de cadastro inválido ou expirado; copie o comando de novo no painel.")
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
