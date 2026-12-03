//go:build !windows

package main

import (
	"os"
	"syscall"
)

// trocarExecutavel substitui o arquivo e o próprio processo pelo binário novo.
// O exec mantém o PID: systemd e launchd nem percebem (o Restart do systemd
// esperaria 120s e dispararia o alerta de offline)
func trocarExecutavel(executavel, novo string) error {
	// rename é atômico; o processo atual segue com o arquivo antigo até o exec
	if err := os.Rename(novo, executavel); err != nil {
		return err
	}
	return reiniciarProcesso()
}

// reiniciarProcesso troca o processo por uma nova execução do mesmo arquivo,
// mantendo o PID (systemd/launchd não percebem)
func reiniciarProcesso() error {
	executavel, err := os.Executable()
	if err != nil {
		return err
	}
	return syscall.Exec(executavel, os.Args, os.Environ())
}
