package main

import "os"

// trocarExecutavel coloca o binário novo no lugar e encerra o processo; o
// Windows reinicia o serviço (OnFailure=restart, definido ao instalar)
func trocarExecutavel(executavel, novo string) error {
	antigo := executavel + ".antigo"
	os.Remove(antigo)

	// o Windows não deixa sobrescrever um .exe em execução, mas deixa renomear
	if err := os.Rename(executavel, antigo); err != nil {
		return err
	}
	if err := os.Rename(novo, executavel); err != nil {
		os.Rename(antigo, executavel)
		return err
	}

	os.Exit(1)
	return nil
}
