package db

import (
	"context"
	"database/sql"
	"embed"

	_ "github.com/jackc/pgx/v5/stdlib"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/pressly/goose/v3"
)

// Q é usado pelas rotas, como o `db` importado de '@/db' na api em Node
var Q *Queries

//go:embed migrations/*.sql
var migracoes embed.FS

func Conectar(ctx context.Context, url string) (*pgxpool.Pool, error) {
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		return nil, err
	}
	if err := pool.Ping(ctx); err != nil {
		pool.Close()
		return nil, err
	}

	Q = New(pool)
	return pool, nil
}

// Migrar aplica as migrations pendentes de src/db/migrations (embutidas no binário)
func Migrar(url string) error {
	banco, err := sql.Open("pgx", url)
	if err != nil {
		return err
	}
	defer banco.Close()

	goose.SetBaseFS(migracoes)
	if err := goose.SetDialect("postgres"); err != nil {
		return err
	}
	return goose.Up(banco, "migrations")
}
