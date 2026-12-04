package lib

import (
	"bufio"
	"log"
	"os"
	"strings"
)

type Ambiente struct {
	AppEnv           string
	ServerHost       string
	ServerPort       string
	DatabaseURL      string
	WebURL           string
	AllowedOrigins   []string
	BetterAuthSecret string
	AgentEnrollToken string
	ApiPublicURL     string
	TelegramBotToken string
	TelegramChatID   string
	AgentDistDir     string
}

// Env equivale ao `env` de src/lib/env.ts: preenchido uma vez na inicialização
var Env Ambiente

func CarregarEnv() {
	CarregarArquivo(".env")

	Env = Ambiente{
		AppEnv:           opcional("APP_ENV", "development"),
		ServerHost:       os.Getenv("SERVER_HOST"),
		ServerPort:       opcional("SERVER_PORT", "3333"),
		DatabaseURL:      obrigatoria("DATABASE_URL"),
		WebURL:           obrigatoria("WEB_URL"),
		AllowedOrigins:   lista("ALLOWED_ORIGINS"),
		BetterAuthSecret: obrigatoria("BETTER_AUTH_SECRET"),
		AgentEnrollToken: obrigatoria("AGENT_ENROLL_TOKEN"),
		ApiPublicURL:     strings.TrimRight(obrigatoria("API_PUBLIC_URL"), "/"),
		// sem as duas, os alertas aparecem só no painel
		TelegramBotToken: os.Getenv("TELEGRAM_BOT_TOKEN"),
		TelegramChatID:   os.Getenv("TELEGRAM_CHAT_ID"),
		// pasta com os binários do build:agente (instalação e atualização automática)
		AgentDistDir: opcional("AGENT_DIST_DIR", "dist"),
	}

	if len(Env.BetterAuthSecret) < 32 {
		log.Fatal("BETTER_AUTH_SECRET precisa de pelo menos 32 caracteres (openssl rand -base64 32)")
	}
	if len(Env.AgentEnrollToken) < 32 {
		log.Fatal("AGENT_ENROLL_TOKEN precisa de pelo menos 32 caracteres (openssl rand -hex 32)")
	}
}

// CarregarArquivo lê o .env (como o --env-file do Node); variável já definida
// no ambiente tem prioridade
func CarregarArquivo(caminho string) {
	arquivo, err := os.Open(caminho)
	if err != nil {
		return
	}
	defer arquivo.Close()

	leitor := bufio.NewScanner(arquivo)
	for leitor.Scan() {
		linha := strings.TrimSpace(leitor.Text())
		if linha == "" || strings.HasPrefix(linha, "#") {
			continue
		}

		chave, valor, ok := strings.Cut(linha, "=")
		chave = strings.TrimSpace(chave)
		if !ok {
			continue
		}
		if _, existe := os.LookupEnv(chave); existe {
			continue
		}

		os.Setenv(chave, strings.Trim(strings.TrimSpace(valor), `"'`))
	}
}

func obrigatoria(nome string) string {
	valor := os.Getenv(nome)
	if valor == "" {
		log.Fatalf("variável de ambiente %s não definida", nome)
	}
	return valor
}

func opcional(nome, padrao string) string {
	if valor := os.Getenv(nome); valor != "" {
		return valor
	}
	return padrao
}

func lista(nome string) []string {
	itens := []string{}
	for item := range strings.SplitSeq(os.Getenv(nome), ",") {
		if item = strings.TrimSpace(item); item != "" {
			itens = append(itens, item)
		}
	}
	return itens
}
