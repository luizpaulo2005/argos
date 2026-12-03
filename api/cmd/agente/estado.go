package main

import (
	"encoding/json"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"time"
)

// limite para considerar o agente comunicando (a mesma regra do painel)
const limiteContato = 90 * time.Second

// estado é gravado pelo serviço a cada coleta e lido pelo comando status e
// pela bandeja. Sem segredos: o token fica só no argos-agente.json
type estado struct {
	Versao      string    `json:"versao"`
	Servidor    string    `json:"servidor"`
	UltimoEnvio time.Time `json:"ultimoEnvio"`
	UltimoErro  string    `json:"ultimoErro"`
	// última tentativa; parada há mais de 90s = serviço não está rodando
	Tentativa time.Time `json:"tentativa"`
	Parado    bool      `json:"parado"`
}

func caminhoEstado() string {
	return filepath.Join(filepath.Dir(caminhoConfig()), "argos-status.json")
}

// gravarEstado escreve num arquivo temporário e renomeia: quem lê nunca pega
// o arquivo pela metade. 0644: qualquer usuário lê (a bandeja roda sem admin)
func gravarEstado(atual estado) {
	conteudo, err := json.Marshal(atual)
	if err != nil {
		return
	}
	temporario := caminhoEstado() + ".tmp"
	if err := os.WriteFile(temporario, conteudo, 0o644); err != nil {
		log.Printf("falha ao gravar estado: %v", err)
		return
	}
	// no Windows o rename falha se a bandeja estiver lendo; a próxima coleta grava de novo
	_ = os.Rename(temporario, caminhoEstado())
}

func lerEstado() (estado, error) {
	var atual estado
	conteudo, err := os.ReadFile(caminhoEstado())
	if err != nil {
		return atual, err
	}
	return atual, json.Unmarshal(conteudo, &atual)
}

func (e estado) rodando() bool {
	return !e.Parado && time.Since(e.Tentativa) < limiteContato
}

func (e estado) comunicando() bool {
	return e.rodando() && time.Since(e.UltimoEnvio) < limiteContato
}

// situacao descreve o estado em uma frase (comando status e bandeja)
func (e estado) situacao() string {
	switch {
	case !e.rodando():
		return "agente parado"
	case e.comunicando():
		return fmt.Sprintf("enviando dados (último envio há %ds)", int(time.Since(e.UltimoEnvio).Seconds()))
	case e.UltimoErro != "":
		return "sem contato com o servidor: " + e.UltimoErro
	default:
		return "sem contato com o servidor"
	}
}

func mostrarStatus() {
	atual, err := lerEstado()
	if err != nil {
		fmt.Println("agente não instalado ou ainda sem nenhuma coleta")
		os.Exit(1)
	}
	fmt.Printf("Argos Agente %s\n", atual.Versao)
	fmt.Printf("Servidor:  %s\n", atual.Servidor)
	fmt.Printf("Situação:  %s\n", atual.situacao())
}
