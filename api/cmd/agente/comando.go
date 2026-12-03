package main

import (
	"context"
	"fmt"
	"os/exec"
	"runtime"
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
