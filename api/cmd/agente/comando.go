package main

import (
	"context"
	"fmt"
	"os/exec"
	"runtime"
	"strings"
	"time"
)

var acoes = map[string]string{"desligar": "o desligamento", "reiniciar": "a reinicialização"}

// executarComando agenda o desligamento/reinicialização com 1 minuto de aviso
// na tela, para quem estiver usando salvar o trabalho
func executarComando(tipo string) error {
	acao, ok := acoes[tipo]
	if !ok {
		return fmt.Errorf("comando desconhecido %q", tipo)
	}
	aviso := fmt.Sprintf("Argos: o administrador solicitou %s deste computador em 1 minuto. Salve seu trabalho.", acao)

	// no macOS a mensagem do shutdown só aparece em terminais abertos (wall)
	if runtime.GOOS == "darwin" {
		avisarUsuarioMac(aviso)
	}

	var argumentos []string
	if runtime.GOOS == "windows" {
		opcao := "/s"
		if tipo == "reiniciar" {
			opcao = "/r"
		}
		argumentos = []string{opcao, "/t", "60", "/c", aviso}
	} else {
		// Linux e macOS: shutdown -h|-r +minutos mensagem
		opcao := "-h"
		if tipo == "reiniciar" {
			opcao = "-r"
		}
		argumentos = []string{opcao, "+1", aviso}
	}

	contexto, cancelar := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancelar()
	if saida, err := exec.CommandContext(contexto, "shutdown", argumentos...).CombinedOutput(); err != nil {
		return fmt.Errorf("%w: %s", err, saida)
	}
	return nil
}

// avisarUsuarioMac abre uma janela de aviso para quem está logado na tela.
// O agente roda como root: o launchctl asuser + sudo -u abre a janela na sessão
// do usuário. Não espera o clique (fecha sozinha em 60s)
func avisarUsuarioMac(aviso string) {
	uid, usuario, ok := usuarioConsole()
	if !ok {
		return
	}

	script := fmt.Sprintf(`display dialog %q with title "Argos" buttons {"OK"} default button 1 with icon caution giving up after 60`, aviso)
	janela := exec.Command("launchctl", "asuser", uid, "sudo", "-u", usuario, "osascript", "-e", script)
	if janela.Start() == nil {
		go janela.Wait()
	}
}

// usuarioConsole devolve o uid e o nome de quem está logado na tela do Mac.
// root = tela de login, ninguém logado
func usuarioConsole() (uid, usuario string, ok bool) {
	saida, err := exec.Command("stat", "-f", "%u %Su", "/dev/console").Output()
	if err != nil {
		return "", "", false
	}
	uid, usuario, _ = strings.Cut(strings.TrimSpace(string(saida)), " ")
	return uid, usuario, usuario != "" && usuario != "root"
}
