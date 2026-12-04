package agente

import (
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"

	"argos/src/lib"
)

func TestBaixarAgente(t *testing.T) {
	lib.Env.AgentDistDir = t.TempDir()
	os.WriteFile(filepath.Join(lib.Env.AgentDistDir, "argos-agente-linux-amd64"), []byte("binario"), 0o644)
	os.WriteFile(filepath.Join(lib.Env.AgentDistDir, "argos-agente-linux-amd64.sig"), []byte("assinatura\n"), 0o644)
	os.WriteFile(filepath.Join(lib.Env.AgentDistDir, "segredo.txt"), []byte("nao"), 0o644)

	mux := http.NewServeMux()
	mux.HandleFunc("GET /agente/download/{arquivo}", BaixarAgente)

	pedir := func(arquivo, etag string) *httptest.ResponseRecorder {
		requisicao := httptest.NewRequest(http.MethodGet, "/agente/download/"+arquivo, nil)
		if etag != "" {
			requisicao.Header.Set("If-None-Match", etag)
		}
		resposta := httptest.NewRecorder()
		mux.ServeHTTP(resposta, requisicao)
		return resposta
	}

	primeira := pedir("argos-agente-linux-amd64", "")
	if primeira.Code != http.StatusOK || primeira.Body.String() != "binario" {
		t.Fatalf("download: %d %q", primeira.Code, primeira.Body.String())
	}
	if assinatura := primeira.Header().Get("X-Assinatura"); assinatura != "assinatura" {
		t.Errorf("X-Assinatura deveria trazer o .sig, obteve %q", assinatura)
	}
	etag := primeira.Header().Get("ETag")
	hash := sha256.Sum256([]byte("binario"))
	if etag != `"`+hex.EncodeToString(hash[:])+`"` {
		t.Errorf("ETag deveria ser o sha256 entre aspas, obteve %s", etag)
	}

	if mesma := pedir("argos-agente-linux-amd64", etag); mesma.Code != http.StatusNotModified {
		t.Errorf("mesmo hash deveria dar 304, deu %d", mesma.Code)
	}
	if diferente := pedir("argos-agente-linux-amd64", `"outro"`); diferente.Code != http.StatusOK {
		t.Errorf("hash diferente deveria baixar, deu %d", diferente.Code)
	}
	if fora := pedir("segredo.txt", ""); fora.Code != http.StatusNotFound {
		t.Errorf("arquivo fora do padrão deveria dar 404, deu %d", fora.Code)
	}
	if inexistente := pedir("argos-agente-windows-arm64.exe", ""); inexistente.Code != http.StatusNotFound {
		t.Errorf("binário que não existe deveria dar 404, deu %d", inexistente.Code)
	}
}
