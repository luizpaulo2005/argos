package alerta

import "github.com/danielgtaylor/huma/v2"

func Rotas(api huma.API) {
	obterAlertas(api)
	obterRegrasAlerta(api)
	atualizarRegraAlerta(api)
}
