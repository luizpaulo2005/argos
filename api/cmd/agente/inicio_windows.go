package main

import (
	"log"
	"os"
	"strings"

	"golang.org/x/sys/windows/registry"
)

const (
	chaveInicio = `Software\Microsoft\Windows\CurrentVersion\Run`
	nomeInicio  = "ArgosAgente"
)

// garantirInicioBandeja abre a bandeja no login de todos os usuários (HKLM\Run).
// Roda no início do serviço (SYSTEM): vale também para agentes atualizados
func garantirInicioBandeja() {
	executavel, err := os.Executable()
	if err != nil {
		return
	}
	// durante a atualização o executável antigo fica renomeado com .antigo
	executavel = strings.TrimSuffix(executavel, ".antigo")

	chave, _, err := registry.CreateKey(registry.LOCAL_MACHINE, chaveInicio, registry.SET_VALUE)
	if err != nil {
		log.Printf("falha ao registrar a bandeja no login: %v", err)
		return
	}
	defer chave.Close()
	_ = chave.SetStringValue(nomeInicio, `"`+executavel+`" bandeja`)
}

func removerInicioBandeja() {
	chave, err := registry.OpenKey(registry.LOCAL_MACHINE, chaveInicio, registry.SET_VALUE)
	if err != nil {
		return
	}
	defer chave.Close()
	_ = chave.DeleteValue(nomeInicio)
}
