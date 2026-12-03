package evento

import "github.com/danielgtaylor/huma/v2"

func Rotas(api huma.API) {
	obterEventos(api)
	obterRegrasEvento(api)
	atualizarRegraEvento(api)
}
