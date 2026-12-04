package http

import (
	"encoding/json"
	"log"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humago"

	"argos/src/http/middlewares"
	"argos/src/http/routes/agente"
	"argos/src/http/routes/alerta"
	"argos/src/http/routes/dispositivo"
	"argos/src/http/routes/evento"
	"argos/src/lib"
)

func novaApi(mux *http.ServeMux) huma.API {
	huma.NewError = novoErro

	config := huma.DefaultConfig("Argos API", "0.1.0")
	config.DocsRenderer = huma.DocsRendererScalar

	// docs (/docs) só fora de produção, como o Scalar da api em Node
	if lib.Env.AppEnv == "production" {
		config.DocsPath = ""
		config.OpenAPIPath = ""
	}

	api := humago.New(mux, config)

	agente.Rotas(api)
	mux.HandleFunc("GET /agente/download/{arquivo}", agente.BaixarAgente)
	alerta.Rotas(api)
	dispositivo.Rotas(api)
	evento.Rotas(api)

	return api
}

func Iniciar() error {
	mux := http.NewServeMux()
	novaApi(mux)

	origens := append([]string{lib.Env.WebURL}, lib.Env.AllowedOrigins...)

	servidor := &http.Server{
		// SERVER_HOST vazio = todas as interfaces; atrás do Caddy, 127.0.0.1
		Addr:              lib.Env.ServerHost + ":" + lib.Env.ServerPort,
		Handler:           middlewares.Cors(origens, middlewares.Seguranca(origens, mux)),
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		// download do binário do agente (~10MB) pela VPN pode demorar
		WriteTimeout: 5 * time.Minute,
		IdleTimeout:  2 * time.Minute,
	}

	log.Printf("api ouvindo em %s", servidor.Addr)
	return servidor.ListenAndServe()
}

// OpenAPI devolve o contrato da api, usado para gerar os tipos do web
func OpenAPI() ([]byte, error) {
	api := novaApi(http.NewServeMux())
	return json.MarshalIndent(api.OpenAPI(), "", "  ")
}
