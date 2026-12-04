package agente

import (
	"context"
	"fmt"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"argos/src/http/middlewares"
	"argos/src/lib"
)

type obterComandoInstalacaoOutput struct {
	Body struct {
		Linux    string `json:"linux" doc:"Linux e macOS"`
		Windows  string `json:"windows" doc:"PowerShell como administrador"`
		Servidor string `json:"servidor" doc:"API_PUBLIC_URL usada nos comandos; o web troca o host para instalar pela VPN"`
	}
}

func obterComandoInstalacao(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "obter-comando-instalacao",
		Method:      http.MethodGet,
		Path:        "/agente/comando-instalacao",
		Tags:        []string{"agente"},
		Summary:     "Obter comando de instalação",
		Description: "Comando para instalar o agente como serviço em um novo dispositivo; o token de cadastro dele vale 1h",
		Middlewares: huma.Middlewares{middlewares.Auth(api), middlewares.Admin(api)},
	}, func(ctx context.Context, _ *struct{}) (*obterComandoInstalacaoOutput, error) {
		url := lib.Env.ApiPublicURL
		// token novo a cada pedido: o comando colado fica no histórico do shell
		tokenCadastro := gerarTokenCadastro(lib.Env.AgentEnrollToken, time.Now())
		argumentos := fmt.Sprintf("instalar --servidor %s --token-cadastro %s", url, tokenCadastro)

		resposta := &obterComandoInstalacaoOutput{}
		resposta.Body.Servidor = url
		// baixa o binário certo para o sistema/arquitetura (uname) direto da api
		resposta.Body.Linux = fmt.Sprintf(
			`S=$(uname -s | tr A-Z a-z); A=$(uname -m | sed 's/x86_64/amd64/;s/aarch64/arm64/'); `+
				`sudo mkdir -p /usr/local/bin && sudo curl -fsSL -o /usr/local/bin/argos-agente %s/agente/download/argos-agente-$S-$A && `+
				`sudo chmod +x /usr/local/bin/argos-agente && sudo /usr/local/bin/argos-agente %s`,
			url, argumentos,
		)
		// ProgressPreference: a barra de progresso deixa o download do PowerShell 5 muito lento
		resposta.Body.Windows = fmt.Sprintf(
			`$ProgressPreference='SilentlyContinue'; $d="$env:ProgramFiles\Argos"; New-Item -ItemType Directory -Force $d | Out-Null; `+
				`Invoke-WebRequest %s/agente/download/argos-agente-windows-amd64.exe -OutFile "$d\argos-agente.exe"; `+
				`& "$d\argos-agente.exe" %s`,
			url, argumentos,
		)
		return resposta, nil
	})
}
