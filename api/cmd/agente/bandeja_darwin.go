//go:build darwin && cgo

package main

import (
	"fmt"
	"os"
	"os/exec"
	"strings"
)

func prepararBandeja() {}

// %q do Go produz uma string válida em AppleScript (\" e \\)
func osascript(script string) ([]byte, error) {
	return exec.Command("osascript", "-e", script).Output()
}

func pedirTexto(mensagem, padrao string) (string, bool) {
	saida, err := osascript(fmt.Sprintf(
		`text returned of (display dialog %q default answer %q with title "Argos")`,
		mensagem, padrao,
	))
	// Cancelar sai com erro
	texto := strings.TrimSpace(string(saida))
	return texto, err == nil && texto != ""
}

func mostrarMensagem(texto string) {
	_, _ = osascript(fmt.Sprintf(`display dialog %q buttons {"OK"} default button 1 with title "Argos"`, texto))
}

// executarComoAdmin roda o próprio agente como root (pede a senha do Mac)
func executarComoAdmin(argumentos ...string) error {
	executavel, err := os.Executable()
	if err != nil {
		return err
	}
	partes := []string{fmt.Sprintf("quoted form of %q", executavel)}
	for _, argumento := range argumentos {
		partes = append(partes, fmt.Sprintf("quoted form of %q", argumento))
	}
	_, err = osascript("do shell script (" + strings.Join(partes, ` & " " & `) + ") with administrator privileges")
	return err
}
