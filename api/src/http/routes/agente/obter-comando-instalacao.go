package agente

import (
	"context"
	"fmt"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"argos/src/http/middlewares"
	"argos/src/lib"
)

type obterComandoInstalacaoOutput struct {
	Body struct {
		Linux   string `json:"linux" doc:"Linux e macOS"`
		Windows string `json:"windows" doc:"PowerShell como administrador"`
	}
}

func obterComandoInstalacao(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "obter-comando-instalacao",
		Method:      http.MethodGet,
		Path:        "/agente/comando-instalacao",
		Tags:        []string{"agente"},
		Summary:     "Obter comando de instalação",
		Description: "Comando para instalar o agente como serviço em um novo dispositivo",
		Middlewares: huma.Middlewares{middlewares.Auth(api)},
	}, func(ctx context.Context, _ *struct{}) (*obterComandoInstalacaoOutput, error) {
		argumentos := fmt.Sprintf("instalar --servidor %s --token-cadastro %s", lib.Env.ApiPublicURL, lib.Env.AgentEnrollToken)

		resposta := &obterComandoInstalacaoOutput{}
		resposta.Body.Linux = "sudo install argos-agente /usr/local/bin/ && sudo /usr/local/bin/argos-agente " + argumentos
		resposta.Body.Windows = `.\argos-agente.exe ` + argumentos
		return resposta, nil
	})
}
