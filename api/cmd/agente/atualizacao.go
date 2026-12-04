package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

// download do binário (~10MB) pode passar dos 10s do cliente das coletas
var clienteDownload = &http.Client{Timeout: 5 * time.Minute}

// atualizar baixa o binário da api quando ele é diferente do que está rodando e
// troca o executável. Se houver versão nova, o processo reinicia e não retorna.
// ponytail: confia no HTTPS da api; assinar os binários (ed25519) se a api puder ser comprometida
// Só aceita binário assinado pela chave do cmd/assinar (assinatura.go): api
// invadida ou rede interceptada não instalam nada
func atualizar(servidor string) error {
	executavel, err := os.Executable()
	if err != nil {
		return err
	}
	atual, err := hashArquivo(executavel)
	if err != nil {
		return err
	}

	nome := fmt.Sprintf("argos-agente-%s-%s", runtime.GOOS, runtime.GOARCH)
	if runtime.GOOS == "windows" {
		nome += ".exe"
	}

	requisicao, err := http.NewRequest(http.MethodGet, servidor+"/agente/download/"+nome, nil)
	if err != nil {
		return err
	}
	requisicao.Header.Set("If-None-Match", `"`+atual+`"`)

	resposta, err := clienteDownload.Do(requisicao)
	if err != nil {
		return err
	}
	defer resposta.Body.Close()

	switch resposta.StatusCode {
	case http.StatusNotModified, http.StatusNotFound:
		// já é o mesmo binário, ou a api não tem binário para este sistema
		return nil
	case http.StatusOK:
	default:
		return fmt.Errorf("api respondeu %d", resposta.StatusCode)
	}

	// mesma pasta do executável: o rename no fim não cruza disco
	novo := strings.TrimSuffix(executavel, ".exe") + ".novo" + filepath.Ext(executavel)
	hash, err := baixar(resposta, novo)
	if err != nil {
		os.Remove(novo)
		return err
	}
	// antes de executar o binário novo (o teste de "versao" logo abaixo)
	if err := verificarAssinatura(hash, resposta.Header.Get("X-Assinatura")); err != nil {
		os.Remove(novo)
		return err
	}

	// binário de outra arquitetura ou quebrado não chega a substituir o atual
	contexto, cancelar := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancelar()
	if err := exec.CommandContext(contexto, novo, "versao").Run(); err != nil {
		os.Remove(novo)
		return fmt.Errorf("binário novo não executa: %w", err)
	}

	log.Printf("nova versão do agente baixada, reiniciando")
	return trocarExecutavel(executavel, novo)
}

// baixar grava o corpo da resposta e confere o sha256 com o ETag (download incompleto).
// Devolve o sha256, que é o que a assinatura cobre
func baixar(resposta *http.Response, destino string) ([]byte, error) {
	arquivo, err := os.OpenFile(destino, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0o755)
	if err != nil {
		return nil, err
	}

	hash := sha256.New()
	_, err = io.Copy(io.MultiWriter(arquivo, hash), resposta.Body)
	if erroFechar := arquivo.Close(); err == nil {
		err = erroFechar
	}
	if err != nil {
		return nil, err
	}

	soma := hash.Sum(nil)
	if `"`+hex.EncodeToString(soma)+`"` != resposta.Header.Get("ETag") {
		return nil, errors.New("download corrompido (sha256 diferente do ETag)")
	}
	return soma, nil
}

func hashArquivo(caminho string) (string, error) {
	arquivo, err := os.Open(caminho)
	if err != nil {
		return "", err
	}
	defer arquivo.Close()

	hash := sha256.New()
	if _, err := io.Copy(hash, arquivo); err != nil {
		return "", err
	}
	return hex.EncodeToString(hash.Sum(nil)), nil
}

// limparAntigo apaga o executável que o Windows deixou renomeado na última atualização
func limparAntigo() {
	if executavel, err := os.Executable(); err == nil {
		os.Remove(executavel + ".antigo")
	}
}
