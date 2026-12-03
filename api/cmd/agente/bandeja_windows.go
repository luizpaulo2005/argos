package main

import (
	"fmt"
	"os"
	"os/exec"
	"strings"
	"syscall"
)

// a bandeja abre pelo HKLM\Run com o mesmo executável do serviço (console):
// solta o console para não ficar uma janela preta aberta
func prepararBandeja() {
	_, _, _ = syscall.NewLazyDLL("kernel32.dll").NewProc("FreeConsole").Call()
}

// powershell roda sem abrir janela (CREATE_NO_WINDOW)
func powershell(script string) *exec.Cmd {
	comando := exec.Command("powershell", "-NoProfile", "-Command", script)
	comando.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	return comando
}

// aspas escapa texto para string entre aspas simples do PowerShell
func aspas(texto string) string {
	return "'" + strings.ReplaceAll(texto, "'", "''") + "'"
}

func pedirTexto(mensagem, padrao string) (string, bool) {
	saida, err := powershell(fmt.Sprintf(
		`Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.Interaction]::InputBox(%s, 'Argos', %s)`,
		aspas(mensagem), aspas(padrao),
	)).Output()
	texto := strings.TrimSpace(string(saida))
	// Cancelar devolve vazio
	return texto, err == nil && texto != ""
}

func mostrarMensagem(texto string) {
	_ = powershell(fmt.Sprintf(
		`Add-Type -AssemblyName PresentationFramework; [System.Windows.MessageBox]::Show(%s, 'Argos') | Out-Null`,
		aspas(texto),
	)).Run()
}

// executarComoAdmin roda o próprio agente elevado (pede o UAC) e espera
func executarComoAdmin(argumentos ...string) error {
	executavel, err := os.Executable()
	if err != nil {
		return err
	}
	executavel = strings.TrimSuffix(executavel, ".antigo")

	lista := make([]string, len(argumentos))
	for i, argumento := range argumentos {
		lista[i] = aspas(argumento)
	}
	// UAC recusado: o Start-Process lança erro e o PowerShell sai com 1
	return powershell(fmt.Sprintf(
		`$p = Start-Process -FilePath %s -ArgumentList %s -Verb RunAs -WindowStyle Hidden -Wait -PassThru; exit $p.ExitCode`,
		aspas(executavel), strings.Join(lista, ","),
	)).Run()
}
