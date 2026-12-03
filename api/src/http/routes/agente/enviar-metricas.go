package agente

import (
	"context"
	"errors"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"argos/src/coleta"
	"argos/src/db"
	"argos/src/evento"
)

type enviarMetricasOutput struct {
	Body coleta.RespostaMetricas
}

type enviarMetricasInput struct {
	Authorization string `header:"Authorization" required:"true" doc:"Bearer <token do agente>"`
	Body          coleta.Amostra
}

func enviarMetricas(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID:   "enviar-metricas",
		Method:        http.MethodPost,
		Path:          "/agente/metricas",
		Tags:          []string{"agente"},
		Summary:       "Enviar métricas",
		Description:   "Recebe a coleta do agente (a cada 30s) e devolve o comando pendente, se houver",
		DefaultStatus: http.StatusOK,
	}, func(ctx context.Context, input *enviarMetricasInput) (*enviarMetricasOutput, error) {
		tokenHash, err := hashDoCabecalho(input.Authorization)
		if err != nil {
			return nil, err
		}

		amostra := input.Body
		sistema := amostra.Sistema

		// 0 = máquina sem sensor (ou agente antigo): grava nulo, não 0 °C
		var temperatura *float64
		if amostra.TemperaturaCpu > 0 {
			temperatura = &amostra.TemperaturaCpu
		}
		// agente antigo não manda a lista: a coluna não aceita nulo
		temperaturas := amostra.Temperaturas
		if temperaturas == nil {
			temperaturas = []coleta.Temperatura{}
		}
		var cargaBateria *float64
		if amostra.Bateria != nil {
			cargaBateria = &amostra.Bateria.Carga
		}

		dispositivo, err := db.Q.AtualizarDispositivo(ctx, db.AtualizarDispositivoParams{
			TokenHash:      tokenHash,
			Hostname:       sistema.Hostname,
			Ip:             sistema.IP,
			Sistema:        sistema.Sistema,
			Plataforma:     sistema.Plataforma,
			VersaoSistema:  sistema.VersaoSistema,
			Kernel:         sistema.Kernel,
			Arquitetura:    sistema.Arquitetura,
			VersaoAgente:   sistema.VersaoAgente,
			CpuUso:         amostra.CpuUso,
			MemoriaUsada:   amostra.MemoriaUsada,
			MemoriaTotal:   amostra.MemoriaTotal,
			Uptime:         amostra.Uptime,
			Discos:         amostra.Discos,
			TemperaturaCpu: temperatura,
			Temperaturas:   temperaturas,
			Bateria:        amostra.Bateria,
		})
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, huma.Error401Unauthorized("Token do agente inválido.")
		}
		if err != nil {
			return nil, err
		}

		id := dispositivo.ID
		if dispositivo.VersaoAnterior != sistema.VersaoAgente {
			evento.Registrar(ctx, evento.Atualizado, &id, dispositivo.Nome, nil, dispositivo.VersaoAnterior+" → "+sistema.VersaoAgente)
		}

		err = db.Q.InserirMetrica(ctx, db.InserirMetricaParams{
			DispositivoId:    id,
			CpuUso:           amostra.CpuUso,
			Load1:            amostra.Load1,
			MemoriaUsada:     amostra.MemoriaUsada,
			MemoriaTotal:     amostra.MemoriaTotal,
			SwapUsada:        amostra.SwapUsada,
			SwapTotal:        amostra.SwapTotal,
			RedeRecebidosBps: amostra.RedeRecebidosBps,
			RedeEnviadosBps:  amostra.RedeEnviadosBps,
			TemperaturaCpu:   temperatura,
			BateriaCarga:     cargaBateria,
		})
		if err != nil {
			return nil, err
		}

		// agente antigo ignora o corpo da resposta: a api só envia comando para 0.5.0+
		resposta := &enviarMetricasOutput{}
		comando, err := db.Q.RetirarComando(ctx, id)
		if errors.Is(err, pgx.ErrNoRows) {
			return resposta, nil
		}
		if err != nil {
			return nil, err
		}
		resposta.Body.Comando = &coleta.Comando{ID: comando.ID, Tipo: comando.Tipo}
		return resposta, nil
	})
}
