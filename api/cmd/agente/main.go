package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/kardianos/service"

	"argos/src/coleta"
)

const (
	versao    = "1.2.0"
	intervalo = 30 * time.Second
	// hardware muda pouco: inventário ao iniciar e depois a cada 6h
	intervaloInventario = 6 * time.Hour
	// confere se a api tem um binário novo do agente
	intervaloAtualizacao = time.Hour
)

type configuracao struct {
	Servidor string `json:"servidor"`
	Token    string `json:"token"`
}

type programa struct {
	config configuracao
	estado estado
	parar  chan struct{}
}

var cliente = &http.Client{Timeout: 10 * time.Second}

func main() {
	prog := &programa{}
	servico, err := service.New(prog, &service.Config{
		Name:        "argos-agente",
		DisplayName: "Argos Agente",
		Description: "Envia saúde e uso de recursos deste dispositivo para o Argos",
		// Windows: processo encerrado (ex: atualização) volta sozinho em 5s
		Option: service.KeyValue{"OnFailure": "restart", "OnFailureDelayDuration": "5s"},
	})
	if err != nil {
		log.Fatal(err)
	}

	// sem argumentos: executado pelo gerenciador de serviços (ou no terminal, até Ctrl+C)
	if len(os.Args) < 2 {
		if err := servico.Run(); err != nil {
			log.Fatal(err)
		}
		return
	}

	switch os.Args[1] {
	// usado pela atualização para conferir se o binário baixado executa
	case "versao":
		fmt.Println(versao)
	case "instalar":
		instalar(servico, os.Args[2:])
	case "desinstalar":
		_ = servico.Stop()
		if err := servico.Uninstall(); err != nil {
			log.Fatalf("falha ao desinstalar: %v", err)
		}
		removerInicioBandeja()
		_ = os.Remove(caminhoConfig())
		_ = os.Remove(caminhoEstado())
		fmt.Println("agente desinstalado")

	// sem admin: versão, servidor e se está comunicando
	case "status":
		mostrarStatus()
	// ícone na bandeja do usuário logado (Windows e Mac compilado no Mac)
	case "bandeja":
		executarBandeja()

	// os três abaixo exigem administrador (a bandeja chama elevando)
	case "servidor":
		if len(os.Args) < 3 {
			fmt.Println("uso: argos-agente servidor https://host:porta")
			os.Exit(1)
		}
		if err := trocarServidor(servico, os.Args[2]); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		fmt.Println("servidor trocado e agente reiniciado")
	case "parar":
		if err := servico.Stop(); err != nil {
			log.Fatalf("falha ao parar (rode como administrador): %v", err)
		}
		fmt.Println("agente parado (volta a rodar no próximo boot ou com: argos-agente iniciar)")
	case "iniciar":
		if err := servico.Start(); err != nil {
			log.Fatalf("falha ao iniciar (rode como administrador): %v", err)
		}
		fmt.Println("agente iniciado")

	default:
		fmt.Println("uso: argos-agente instalar --servidor <url> --token-cadastro <token>")
		fmt.Println("     argos-agente desinstalar")
		fmt.Println("     argos-agente status")
		fmt.Println("     argos-agente servidor <url>      (administrador)")
		fmt.Println("     argos-agente parar | iniciar     (administrador)")
		fmt.Println("     argos-agente bandeja")
		fmt.Println("     argos-agente versao")
		os.Exit(1)
	}
}

// instalar cadastra o dispositivo na api, salva o token e registra o serviço
func instalar(servico service.Service, argumentos []string) {
	flags := flag.NewFlagSet("instalar", flag.ExitOnError)
	servidor := flags.String("servidor", "", "URL da api (ex: https://argos-api.exemplo.com)")
	tokenCadastro := flags.String("token-cadastro", "", "AGENT_ENROLL_TOKEN da api")
	flags.Parse(argumentos)

	if *servidor == "" || *tokenCadastro == "" {
		flags.Usage()
		os.Exit(1)
	}
	url := strings.TrimRight(*servidor, "/")
	if !enderecoServidor.MatchString(url) {
		log.Fatalf("endereço inválido %q: use https://host:porta", *servidor)
	}

	coletor := &coleta.Coletor{Versao: versao}
	amostra, err := coletor.Coletar(url)
	if err != nil {
		log.Fatalf("falha ao ler dados do sistema: %v", err)
	}

	var resposta struct {
		Token string `json:"token"`
	}
	corpo := map[string]any{"tokenCadastro": *tokenCadastro, "sistema": amostra.Sistema}
	if err := postar(url+"/agente/cadastro", "", corpo, &resposta); err != nil {
		log.Fatalf("falha no cadastro: %v", err)
	}

	config, err := json.Marshal(configuracao{Servidor: url, Token: resposta.Token})
	if err != nil {
		log.Fatal(err)
	}
	// 0600: só root (ou o administrador) lê o token
	if err := os.WriteFile(caminhoConfig(), config, 0o600); err != nil {
		log.Fatalf("falha ao salvar configuração: %v", err)
	}

	if err := servico.Install(); err != nil {
		log.Fatalf("falha ao instalar serviço: %v", err)
	}
	if err := servico.Start(); err != nil {
		log.Fatalf("falha ao iniciar serviço: %v", err)
	}
	fmt.Println("agente instalado e enviando métricas")
}

func (p *programa) Start(_ service.Service) error {
	conteudo, err := os.ReadFile(caminhoConfig())
	if err != nil {
		return fmt.Errorf("agente não instalado (rode: argos-agente instalar): %w", err)
	}
	if err := json.Unmarshal(conteudo, &p.config); err != nil {
		return err
	}

	limparAntigo()
	garantirInicioBandeja()

	p.estado = estado{Versao: versao, Servidor: p.config.Servidor}
	p.parar = make(chan struct{})
	go p.executar()
	return nil
}

func (p *programa) Stop(_ service.Service) error {
	close(p.parar)
	// a bandeja mostra "parado" na hora, sem esperar os 90s sem tentativa
	p.estado.Parado = true
	gravarEstado(p.estado)
	return nil
}

func (p *programa) executar() {
	coletor := &coleta.Coletor{Versao: versao}
	relogio := time.NewTicker(intervalo)
	defer relogio.Stop()

	var ultimoInventario, ultimaAtualizacao time.Time

	for {
		// falha (api fora, rede caiu) só é registrada; a próxima coleta tenta de novo
		comando, err := p.enviar(coletor)
		p.estado.Tentativa = time.Now()
		if err != nil {
			log.Printf("falha ao enviar coleta: %v", err)
			p.estado.UltimoErro = err.Error()
		} else {
			p.estado.UltimoEnvio = p.estado.Tentativa
			p.estado.UltimoErro = ""
		}
		gravarEstado(p.estado)

		// comando do painel, entregue na resposta da coleta
		if comando != nil {
			switch comando.Tipo {
			case "atualizar":
				// zera o relógio: a verificação de atualização logo abaixo roda agora
				ultimaAtualizacao = time.Time{}
			case "reiniciar-agente":
				log.Printf("reiniciando o agente a pedido do painel")
				if err := reiniciarProcesso(); err != nil {
					log.Printf("falha ao reiniciar o agente: %v", err)
				}
			default:
				if err := executarComando(comando.Tipo); err != nil {
					log.Printf("falha ao executar %s: %v", comando.Tipo, err)
				}
			}
		}

		if time.Since(ultimoInventario) >= intervaloInventario {
			if err := postar(p.config.Servidor+"/agente/inventario", p.config.Token, coleta.ColetarInventario(), nil); err != nil {
				log.Printf("falha ao enviar inventário: %v", err)
			} else {
				ultimoInventario = time.Now()
			}
		}

		if time.Since(ultimaAtualizacao) >= intervaloAtualizacao {
			// marca antes: falha espera a próxima hora em vez de repetir a cada 30s
			ultimaAtualizacao = time.Now()
			if err := atualizar(p.config.Servidor); err != nil {
				log.Printf("falha ao atualizar o agente: %v", err)
			}
		}

		select {
		case <-p.parar:
			return
		case <-relogio.C:
		}
	}
}

func (p *programa) enviar(coletor *coleta.Coletor) (*coleta.Comando, error) {
	amostra, err := coletor.Coletar(p.config.Servidor)
	if err != nil {
		return nil, err
	}

	var resposta coleta.RespostaMetricas
	if err := postar(p.config.Servidor+"/agente/metricas", p.config.Token, amostra, &resposta); err != nil {
		return nil, err
	}
	return resposta.Comando, nil
}

func postar(url, token string, corpo, resposta any) error {
	conteudo, err := json.Marshal(corpo)
	if err != nil {
		return err
	}

	requisicao, err := http.NewRequest(http.MethodPost, url, bytes.NewReader(conteudo))
	if err != nil {
		return err
	}
	requisicao.Header.Set("Content-Type", "application/json")
	if token != "" {
		requisicao.Header.Set("Authorization", "Bearer "+token)
	}

	retorno, err := cliente.Do(requisicao)
	if err != nil {
		return err
	}
	defer retorno.Body.Close()

	if retorno.StatusCode >= 300 {
		mensagem, _ := io.ReadAll(io.LimitReader(retorno.Body, 1024))
		return fmt.Errorf("api respondeu %d: %s", retorno.StatusCode, mensagem)
	}
	if resposta == nil {
		return nil
	}
	// api antiga responde 204 sem corpo: nada a ler não é erro
	if err := json.NewDecoder(retorno.Body).Decode(resposta); err != nil && !errors.Is(err, io.EOF) {
		return err
	}
	return nil
}

// ponytail: config ao lado do executável; mover para /etc e ProgramData se instalar em outro lugar virar problema
func caminhoConfig() string {
	executavel, err := os.Executable()
	if err != nil {
		log.Fatal("não foi possível localizar o executável do agente")
	}
	return filepath.Join(filepath.Dir(executavel), "argos-agente.json")
}
