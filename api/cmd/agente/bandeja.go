//go:build windows || (darwin && cgo)

package main

import (
	"os"
	"os/exec"
	"strings"
	"time"

	"fyne.io/systray"
)

// Windows sempre; Mac só no binário compilado no Mac com cgo (build:agente:mac)
const temBandeja = true

// executarBandeja roda como o usuário logado (sem admin): lê o argos-status.json
// que o serviço grava e chama o próprio agente elevado para as ações de admin
func executarBandeja() {
	prepararBandeja()
	systray.Run(montarBandeja, nil)
}

func montarBandeja() {
	systray.SetTooltip("Argos Agente")

	titulo := systray.AddMenuItem("Argos Agente "+versao, "")
	titulo.Disable()
	situacao := systray.AddMenuItem("", "")
	situacao.Disable()
	servidor := systray.AddMenuItem("", "")
	servidor.Disable()
	systray.AddSeparator()
	trocar := systray.AddMenuItem("Trocar servidor…", "Requer administrador")
	pararIniciar := systray.AddMenuItem("Parar agente", "Requer administrador")
	systray.AddSeparator()
	fechar := systray.AddMenuItem("Fechar ícone", "O agente continua rodando")

	var atual estado
	atualizar := func() {
		lido, err := lerEstado()
		if err != nil {
			systray.SetIcon(icone(false))
			situacao.SetTitle("Agente não instalado ou sem coleta")
			return
		}
		atual = lido

		// o agente se atualizou: abre a bandeja da versão nova
		if atual.Versao != "" && atual.Versao != versao {
			reabrirBandeja()
			return
		}

		systray.SetIcon(icone(atual.comunicando()))
		systray.SetTooltip("Argos Agente: " + atual.situacao())
		situacao.SetTitle(resumir(atual.situacao(), 60))
		servidor.SetTitle("Servidor: " + atual.Servidor)
		if atual.rodando() {
			pararIniciar.SetTitle("Parar agente")
		} else {
			pararIniciar.SetTitle("Iniciar agente")
		}
	}

	atualizar()
	relogio := time.NewTicker(5 * time.Second)

	go func() {
		for {
			select {
			case <-relogio.C:
				atualizar()

			case <-trocar.ClickedCh:
				endereco, ok := pedirTexto("Novo endereço do servidor (ex: https://100.64.0.10:4801):", atual.Servidor)
				if !ok || endereco == atual.Servidor {
					continue
				}
				if !enderecoServidor.MatchString(endereco) {
					mostrarMensagem("Endereço inválido. Use https://host:porta, sem barra no final.")
					continue
				}
				if err := executarComoAdmin("servidor", endereco); err != nil {
					mostrarMensagem("Não foi possível trocar o servidor: ele não respondeu, a CA do Caddy não está instalada ou a permissão foi negada.")
					continue
				}
				atualizar()

			case <-pararIniciar.ClickedCh:
				acao := "parar"
				if !atual.rodando() {
					acao = "iniciar"
				}
				if err := executarComoAdmin(acao); err != nil {
					mostrarMensagem("Não foi possível " + acao + " o agente (permissão negada?).")
				}
				atualizar()

			case <-fechar.ClickedCh:
				systray.Quit()
				return
			}
		}
	}()
}

// reabrirBandeja abre o binário novo (mesmo caminho) e encerra este
func reabrirBandeja() {
	executavel, err := os.Executable()
	if err != nil {
		return
	}
	executavel = strings.TrimSuffix(executavel, ".antigo")
	if exec.Command(executavel, "bandeja").Start() == nil {
		systray.Quit()
	}
}

func resumir(texto string, tamanho int) string {
	runas := []rune(texto)
	if len(runas) <= tamanho {
		return texto
	}
	return string(runas[:tamanho-1]) + "…"
}
