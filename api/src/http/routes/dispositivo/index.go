package dispositivo

import "github.com/danielgtaylor/huma/v2"

func Rotas(api huma.API) {
	obterDispositivos(api)
	obterDispositivo(api)
	obterMetricasDispositivo(api)
	renomearDispositivo(api)
	enviarComando(api)
	atualizarAgentes(api)
	removerDispositivo(api)
}
