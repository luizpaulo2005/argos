package middlewares

import (
	"context"
	"errors"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"argos/src/auth"
	"argos/src/db"
	"argos/src/lib"
)

// Auth exige uma sessão válida do better-auth; vai em Middlewares de cada rota
// do painel, como o `.register(auth)` das rotas Fastify
func Auth(api huma.API) func(huma.Context, func(huma.Context)) {
	return func(ctx huma.Context, proximo func(huma.Context)) {
		token, ok := auth.TokenDaSessao(ctx.Header("Cookie"), lib.Env.BetterAuthSecret)
		if !ok {
			huma.WriteErr(api, ctx, http.StatusUnauthorized, "Não autenticado.")
			return
		}

		sessao, err := db.Q.ObterSessao(ctx.Context(), token)
		if errors.Is(err, pgx.ErrNoRows) {
			huma.WriteErr(api, ctx, http.StatusUnauthorized, "Sessão expirada.")
			return
		}
		if err != nil {
			huma.WriteErr(api, ctx, http.StatusInternalServerError, "falha ao consultar sessão", err)
			return
		}

		usuario := UsuarioLogado{
			ID:          sessao.UserId,
			Nome:        sessao.Name,
			Papel:       sessao.Role,
			DoisFatores: sessao.DoisFatores,
		}
		proximo(huma.WithValue(ctx, chaveUsuario{}, usuario))
	}
}

type chaveUsuario struct{}

type UsuarioLogado struct {
	ID          string
	Nome        string
	Papel       string // admin ou leitor
	DoisFatores bool   // verificação em duas etapas ligada
}

// Usuario devolve o usuário logado (rotas com o middleware Auth)
func Usuario(ctx context.Context) UsuarioLogado {
	usuario, _ := ctx.Value(chaveUsuario{}).(UsuarioLogado)
	return usuario
}

// Admin vem depois do Auth: leitor só consulta; tudo que altera ou expõe o
// token de cadastro exige admin
func Admin(api huma.API) func(huma.Context, func(huma.Context)) {
	return func(ctx huma.Context, proximo func(huma.Context)) {
		usuario := Usuario(ctx.Context())
		if usuario.Papel != "admin" {
			huma.WriteErr(api, ctx, http.StatusForbidden, "Apenas administradores podem fazer isso.")
			return
		}
		// admin desliga e atualiza o parque inteiro: só senha não basta
		if !usuario.DoisFatores {
			huma.WriteErr(api, ctx, http.StatusForbidden, "Ative a verificação em duas etapas em Segurança da conta para fazer isso.")
			return
		}
		proximo(ctx)
	}
}
