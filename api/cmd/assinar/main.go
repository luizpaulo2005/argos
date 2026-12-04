// assinar gera a chave ed25519 dos agentes e assina os binários do dist.
// O caminho da chave privada vem do AGENT_SIGNING_KEY (ambiente ou .env).
//
//	go run ./cmd/assinar chave   cria a chave e grava a pública no agente
//	go run ./cmd/assinar         assina todo argos-agente-* do AGENT_DIST_DIR
package main

import (
	"crypto/ed25519"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"fmt"
	"io"
	"log"
	"os"
	"path/filepath"
	"strings"

	"argos/src/lib"
)

// embutida no agente (//go:embed): o binário só aceita o que esta chave assinou
const caminhoPublica = "cmd/agente/assinatura.pub"

func main() {
	lib.CarregarArquivo(".env")

	caminhoChave := os.Getenv("AGENT_SIGNING_KEY")
	if caminhoChave == "" {
		log.Fatal("defina AGENT_SIGNING_KEY com o caminho da chave privada (fora do repositório)")
	}

	if len(os.Args) > 1 && os.Args[1] == "chave" {
		if err := gerarChave(caminhoChave); err != nil {
			log.Fatal(err)
		}
		return
	}

	pasta := os.Getenv("AGENT_DIST_DIR")
	if pasta == "" {
		pasta = "dist"
	}
	if err := assinarPasta(caminhoChave, pasta); err != nil {
		log.Fatal(err)
	}
}

func gerarChave(caminho string) error {
	publica, privada, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(caminho), 0o700); err != nil {
		return err
	}
	// O_EXCL: nunca sobrescreve uma chave que os agentes já confiam
	arquivo, err := os.OpenFile(caminho, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o600)
	if err != nil {
		return fmt.Errorf("não criei a chave (já existe?): %w", err)
	}
	_, err = arquivo.WriteString(base64.StdEncoding.EncodeToString(privada.Seed()) + "\n")
	if erroFechar := arquivo.Close(); err == nil {
		err = erroFechar
	}
	if err != nil {
		return err
	}

	if err := os.WriteFile(caminhoPublica, []byte(base64.StdEncoding.EncodeToString(publica)+"\n"), 0o644); err != nil {
		return err
	}
	fmt.Printf("chave privada: %s (guarde um backup; perdeu = reinstalar todos os agentes)\n", caminho)
	fmt.Printf("chave pública: %s (commite)\n", caminhoPublica)
	return nil
}

func assinarPasta(caminhoChave, pasta string) error {
	conteudo, err := os.ReadFile(caminhoChave)
	if err != nil {
		return err
	}
	semente, err := base64.StdEncoding.DecodeString(strings.TrimSpace(string(conteudo)))
	if err != nil || len(semente) != ed25519.SeedSize {
		return errors.New("AGENT_SIGNING_KEY não é uma chave gerada por: go run ./cmd/assinar chave")
	}
	privada := ed25519.NewKeyFromSeed(semente)

	binarios, err := filepath.Glob(filepath.Join(pasta, "argos-agente-*"))
	if err != nil {
		return err
	}
	assinados := 0
	for _, binario := range binarios {
		if strings.HasSuffix(binario, ".sig") {
			continue
		}
		hash, err := hashArquivo(binario)
		if err != nil {
			return err
		}
		assinatura := base64.StdEncoding.EncodeToString(ed25519.Sign(privada, hash))
		if err := os.WriteFile(binario+".sig", []byte(assinatura+"\n"), 0o644); err != nil {
			return err
		}
		assinados++
	}
	if assinados == 0 {
		return fmt.Errorf("nenhum argos-agente-* em %s", pasta)
	}
	fmt.Printf("%d binário(s) assinado(s)\n", assinados)
	return nil
}

func hashArquivo(caminho string) ([]byte, error) {
	arquivo, err := os.Open(caminho)
	if err != nil {
		return nil, err
	}
	defer arquivo.Close()

	hash := sha256.New()
	if _, err := io.Copy(hash, arquivo); err != nil {
		return nil, err
	}
	return hash.Sum(nil), nil
}
