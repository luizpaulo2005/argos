package main

import (
	"context"
	"log"
	"os"

	"argos/src/alerta"
	"argos/src/db"
	servidor "argos/src/http"
	"argos/src/lib"
)

func main() {
	comando := ""
	if len(os.Args) > 1 {
		comando = os.Args[1]
	}

	switch comando {
	// imprime o contrato da api (pnpm --filter @argos/api types)
	case "openapi":
		contrato, err := servidor.OpenAPI()
		if err != nil {
			log.Fatal(err)
		}
		os.Stdout.Write(contrato)

	// aplica as migrations pendentes (pnpm --filter @argos/api db:migrate)
	case "migrar":
		lib.CarregarEnv()
		if err := db.Migrar(lib.Env.DatabaseURL); err != nil {
			log.Fatalf("falha nas migrations: %v", err)
		}

	case "":
		lib.CarregarEnv()
		pool, err := db.Conectar(context.Background(), lib.Env.DatabaseURL)
		if err != nil {
			log.Fatalf("falha ao conectar no banco: %v", err)
		}
		defer pool.Close()

		go alerta.Iniciar()
		log.Fatal(servidor.Iniciar())

	default:
		log.Fatalf("comando desconhecido %q (use: openapi, migrar ou nenhum para subir a api)", comando)
	}
}
