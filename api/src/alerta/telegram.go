package alerta

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"strings"
	"time"

	"argos/src/lib"
)

// limite do Telegram é 4096 caracteres por mensagem
const tamanhoMaximo = 4000

var cliente = &http.Client{Timeout: 10 * time.Second}

// notificar junta os avisos de uma avaliação numa mensagem só: se a rede cair,
// 200 dispositivos offline viram 1 mensagem e não esbarram no limite do Telegram
func notificar(mensagens []string) {
	if len(mensagens) == 0 || lib.Env.TelegramBotToken == "" || lib.Env.TelegramChatID == "" {
		return
	}
	if err := enviarTelegram(resumir(mensagens)); err != nil {
		log.Printf("falha ao enviar alerta ao Telegram: %v", err)
	}
}

func resumir(mensagens []string) string {
	texto := ""
	for i, linha := range mensagens {
		if len(texto)+len(linha) > tamanhoMaximo {
			return texto + fmt.Sprintf("… e mais %d no painel", len(mensagens)-i)
		}
		texto += linha + "\n"
	}
	return strings.TrimSpace(texto)
}

func enviarTelegram(texto string) error {
	corpo, err := json.Marshal(map[string]string{"chat_id": lib.Env.TelegramChatID, "text": texto})
	if err != nil {
		return err
	}

	resposta, err := cliente.Post(
		"https://api.telegram.org/bot"+lib.Env.TelegramBotToken+"/sendMessage",
		"application/json",
		bytes.NewReader(corpo),
	)
	if err != nil {
		// o erro do http traz a URL, que contém o token do bot: não vai para o log
		var erroUrl *url.Error
		if errors.As(err, &erroUrl) {
			return erroUrl.Err
		}
		return err
	}
	defer resposta.Body.Close()

	if resposta.StatusCode != http.StatusOK {
		detalhe, _ := io.ReadAll(io.LimitReader(resposta.Body, 512))
		return fmt.Errorf("telegram respondeu %d: %s", resposta.StatusCode, detalhe)
	}
	return nil
}
