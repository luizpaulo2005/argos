package agente

import "github.com/danielgtaylor/huma/v2"

func Rotas(api huma.API) {
	cadastrarAgente(api)
	enviarMetricas(api)
	enviarInventario(api)
	obterComandoInstalacao(api)
}
