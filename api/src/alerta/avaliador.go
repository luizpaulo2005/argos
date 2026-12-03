package alerta

import (
	"context"
	"fmt"
	"log"
	"time"

	"argos/src/db"
	"argos/src/evento"
)

// mesmo intervalo de coleta do agente: avaliar mais rápido não traz dado novo
const intervalo = 30 * time.Second

type chave struct {
	dispositivoID string
	tipo          string
	alvo          string
}

type violacao struct {
	dispositivoNome string
	valor           float64
}

// Iniciar avalia as regras a cada 30s, abre/resolve alertas e avisa no Telegram
func Iniciar() {
	// api recém-iniciada: espera os agentes renovarem o contato, senão quem ficou
	// sem enviar enquanto a api estava fora apareceria como offline
	time.Sleep(2 * intervalo)

	relogio := time.NewTicker(intervalo)
	defer relogio.Stop()

	for {
		if err := avaliar(context.Background()); err != nil {
			log.Printf("falha ao avaliar alertas: %v", err)
		}
		<-relogio.C
	}
}

func avaliar(ctx context.Context) error {
	lista, err := db.Q.ObterRegrasAlerta(ctx)
	if err != nil {
		return err
	}
	regras := map[string]db.RegraAlerta{}
	for _, regra := range lista {
		regras[regra.Tipo] = regra
	}

	dispositivos, err := db.Q.ObterEstadoDispositivos(ctx, regras["offline"].Minutos)
	if err != nil {
		return err
	}
	cpu, err := minimosRecentes(ctx, regras["cpu"].Minutos)
	if err != nil {
		return err
	}
	memoria, err := minimosRecentes(ctx, regras["memoria"].Minutos)
	if err != nil {
		return err
	}
	temperatura, err := minimosRecentes(ctx, regras["temperatura"].Minutos)
	if err != nil {
		return err
	}

	violacoes := map[chave]violacao{}
	offline := map[string]bool{}

	for _, dispositivo := range dispositivos {
		registrar := func(tipo, alvo string, valor float64) {
			violacoes[chave{dispositivo.ID, tipo, alvo}] = violacao{dispositivo.Nome, valor}
		}

		if !dispositivo.Online {
			offline[dispositivo.ID] = true
			// aparelho pessoal sai de casa e desliga a VPN: não é problema
			if regras["offline"].Ativo && !dispositivo.Pessoal {
				registrar("offline", "", 0)
			}
			continue
		}

		if regra := regras["cpu"]; regra.Ativo {
			if minimo, ok := cpu[dispositivo.ID]; ok && janelaCompleta(minimo.Amostras, regra.Minutos) && minimo.CpuMinimo >= regra.Limite {
				registrar("cpu", "", minimo.CpuMinimo)
			}
		}

		if regra := regras["memoria"]; regra.Ativo {
			if minimo, ok := memoria[dispositivo.ID]; ok && janelaCompleta(minimo.Amostras, regra.Minutos) && minimo.MemoriaMinima >= regra.Limite {
				registrar("memoria", "", minimo.MemoriaMinima)
			}
		}

		if regra := regras["temperatura"]; regra.Ativo {
			// sem sensor a mínima é 0 e nunca passa do limite
			if minimo, ok := temperatura[dispositivo.ID]; ok && janelaCompleta(minimo.Amostras, regra.Minutos) && minimo.TemperaturaMinima >= regra.Limite {
				registrar("temperatura", "", minimo.TemperaturaMinima)
			}
		}

		// disco enche devagar: vale o retrato da última coleta, sem janela de tempo
		if regra := regras["disco"]; regra.Ativo {
			for _, disco := range dispositivo.Discos {
				if disco.Total == 0 {
					continue
				}
				if uso := float64(disco.Usado) * 100 / float64(disco.Total); uso >= regra.Limite {
					registrar("disco", disco.Ponto, uso)
				}
			}
		}
	}

	var mensagens []string

	abertos, err := db.Q.ObterAlertasAbertos(ctx)
	if err != nil {
		return err
	}
	jaAbertos := map[chave]bool{}
	for _, alerta := range abertos {
		atual := chave{alerta.DispositivoId, alerta.Tipo, alerta.Alvo}
		jaAbertos[atual] = true

		if _, continua := violacoes[atual]; continua {
			continue
		}
		// dispositivo offline não envia métricas: CPU, memória e disco ficam como estão
		if offline[alerta.DispositivoId] && alerta.Tipo != "offline" {
			continue
		}

		if err := db.Q.ResolverAlerta(ctx, alerta.ID); err != nil {
			return err
		}
		// regra desligada (ou offline de aparelho pessoal) resolve sem avisar
		if regras[alerta.Tipo].Ativo && !(alerta.Pessoal && alerta.Tipo == "offline") {
			mensagens = append(mensagens, mensagem(alerta.DispositivoNome, alerta.Tipo, alerta.Alvo, 0, false))
		}
	}

	for atual, problema := range violacoes {
		if jaAbertos[atual] {
			continue
		}
		criados, err := db.Q.AbrirAlerta(ctx, db.AbrirAlertaParams{
			DispositivoId: atual.dispositivoID,
			Tipo:          atual.tipo,
			Alvo:          atual.alvo,
			Valor:         problema.valor,
		})
		if err != nil {
			return err
		}
		if criados > 0 {
			mensagens = append(mensagens, mensagem(problema.dispositivoNome, atual.tipo, atual.alvo, problema.valor, true))
		}
	}

	// eventos (cadastro, comandos, atualizações) saem na mesma mensagem
	eventos, err := evento.Pendentes(ctx)
	if err != nil {
		log.Printf("falha ao ler eventos: %v", err)
	}
	notificar(append(mensagens, eventos...))
	return nil
}

func minimosRecentes(ctx context.Context, minutos int32) (map[string]db.ObterMinimosRecentesRow, error) {
	linhas, err := db.Q.ObterMinimosRecentes(ctx, minutos)
	if err != nil {
		return nil, err
	}
	porDispositivo := map[string]db.ObterMinimosRecentesRow{}
	for _, linha := range linhas {
		porDispositivo[linha.DispositivoId] = linha
	}
	return porDispositivo, nil
}

// janelaCompleta evita alerta com poucas coletas (ex: agente acabou de ligar).
// ponytail: supõe o agente coletando a cada 30s (2 por minuto), tolera 1 falha
func janelaCompleta(amostras, minutos int32) bool {
	return amostras >= max(1, minutos*2-1)
}

var recursos = map[string]string{"cpu": "CPU", "memoria": "Memória", "disco": "Disco", "temperatura": "Temperatura da CPU"}

func mensagem(dispositivo, tipo, alvo string, valor float64, aberto bool) string {
	if tipo == "offline" {
		if aberto {
			return fmt.Sprintf("🔴 %s está offline", dispositivo)
		}
		return fmt.Sprintf("✅ %s voltou a ficar online", dispositivo)
	}

	recurso := recursos[tipo]
	if alvo != "" {
		recurso += " " + alvo
	}
	if aberto {
		unidade := "%"
		if tipo == "temperatura" {
			unidade = " °C"
		}
		return fmt.Sprintf("🔴 %s: %s em %.0f%s", dispositivo, recurso, valor, unidade)
	}
	return fmt.Sprintf("✅ %s: %s voltou ao normal", dispositivo, recurso)
}
