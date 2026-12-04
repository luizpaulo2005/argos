package main

import (
	"encoding/json"
	"fmt"
	"os"
	"regexp"
	"strings"

	"github.com/kardianos/service"
)

// só protocolo, host e porta: o endereço também vai parar em comando de terminal.
// http só para a api local (desenvolvimento): pela rede o token iria em texto claro
var enderecoServidor = regexp.MustCompile(`^(https://[a-zA-Z0-9.-]+|http://(localhost|127\.0\.0\.1))(:[0-9]{1,5})?$`)

// trocarServidor (administrador) testa o novo endereço, grava na configuração
// e reinicia o serviço. Ex: trocar o IP da rede local pelo IP da VPN
func trocarServidor(servico service.Service, endereco string) error {
	url := strings.TrimRight(strings.TrimSpace(endereco), "/")
	if !enderecoServidor.MatchString(url) {
		return fmt.Errorf("endereço inválido %q: use https://host:porta", endereco)
	}

	// qualquer resposta HTTP (até 404) prova que o servidor responde e o certificado é aceito
	resposta, err := cliente.Get(url + "/agente/download/teste")
	if err != nil {
		return fmt.Errorf("o servidor não respondeu (confira o endereço, a VPN e a CA do Caddy): %w", err)
	}
	resposta.Body.Close()

	conteudo, err := os.ReadFile(caminhoConfig())
	if err != nil {
		return fmt.Errorf("agente não instalado: %w", err)
	}
	var config configuracao
	if err := json.Unmarshal(conteudo, &config); err != nil {
		return err
	}
	config.Servidor = url

	conteudo, err = json.Marshal(config)
	if err != nil {
		return err
	}
	if err := os.WriteFile(caminhoConfig(), conteudo, 0o600); err != nil {
		return fmt.Errorf("sem permissão para gravar a configuração (rode como administrador): %w", err)
	}
	return servico.Restart()
}
