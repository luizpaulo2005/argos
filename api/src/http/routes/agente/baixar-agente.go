package agente

import (
	"crypto/sha256"
	"encoding/hex"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	"argos/src/lib"
)

// só os nomes gerados pelo build:agente; impede ler qualquer outro arquivo
var nomeBinario = regexp.MustCompile(`^argos-agente-(linux|darwin|windows)-(amd64|arm64)(\.exe)?$`)

// BaixarAgente serve o binário do agente (instalação e atualização automática).
// O ETag é o sha256: o agente manda If-None-Match com o hash dele e recebe 304
// enquanto o binário não mudar. Fica fora do huma porque devolve arquivo, não JSON
func BaixarAgente(w http.ResponseWriter, r *http.Request) {
	nome := r.PathValue("arquivo")
	if !nomeBinario.MatchString(nome) {
		http.NotFound(w, r)
		return
	}

	arquivo, err := os.Open(filepath.Join(lib.Env.AgentDistDir, nome))
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer arquivo.Close()

	// ponytail: hash a cada pedido (~10ms por 10MB); cache por data de modificação se pesar
	hash := sha256.New()
	if _, err := io.Copy(hash, arquivo); err != nil {
		http.Error(w, "falha ao ler o binário", http.StatusInternalServerError)
		return
	}
	info, err := arquivo.Stat()
	if err != nil {
		http.Error(w, "falha ao ler o binário", http.StatusInternalServerError)
		return
	}

	// assinatura ed25519 do sha256, gerada por cmd/assinar; sem ela o agente
	// 1.2.0+ recusa a atualização (a instalação por curl não confere)
	if assinatura, err := os.ReadFile(filepath.Join(lib.Env.AgentDistDir, nome+".sig")); err == nil {
		w.Header().Set("X-Assinatura", strings.TrimSpace(string(assinatura)))
	}
	w.Header().Set("ETag", `"`+hex.EncodeToString(hash.Sum(nil))+`"`)
	w.Header().Set("Content-Type", "application/octet-stream")
	// ServeContent responde 304 sozinho quando o If-None-Match bate com o ETag
	http.ServeContent(w, r, nome, info.ModTime(), arquivo)
}
