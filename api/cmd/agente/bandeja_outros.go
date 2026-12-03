//go:build !windows && !(darwin && cgo)

package main

import (
	"fmt"
	"os"
)

// Linux e Mac compilado sem cgo (no servidor): sem ícone, só os comandos
const temBandeja = false

func executarBandeja() {
	fmt.Println("ícone da bandeja indisponível neste binário; use: argos-agente status")
	os.Exit(1)
}
