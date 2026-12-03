package http

import (
	"log"

	"github.com/danielgtaylor/huma/v2"
)

// Mesmo formato { message } da api em Node, que o ky do web já sabe ler
type erroApi struct {
	status   int
	Message  string   `json:"message"`
	Detalhes []string `json:"detalhes,omitempty"`
}

func (e *erroApi) Error() string  { return e.Message }
func (e *erroApi) GetStatus() int { return e.status }

// novoErro substitui o huma.NewError: todo erro da api (validação, 404, 500...)
// passa por aqui, como o errorHandler do Fastify
func novoErro(status int, mensagem string, erros ...error) huma.StatusError {
	// erro inesperado: detalhe vai só para o log, nunca para o cliente
	if status >= 500 {
		log.Printf("erro %d: %s %v", status, mensagem, erros)
		return &erroApi{status: status, Message: "Erro interno do servidor."}
	}

	if status == 422 {
		mensagem = "Dados inválidos."
	}

	detalhes := make([]string, 0, len(erros))
	for _, erro := range erros {
		detalhes = append(detalhes, erro.Error())
	}
	return &erroApi{status: status, Message: mensagem, Detalhes: detalhes}
}
