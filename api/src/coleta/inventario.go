package coleta

import (
	"context"
	"os/exec"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/shirou/gopsutil/v4/cpu"
	"github.com/shirou/gopsutil/v4/mem"
	gnet "github.com/shirou/gopsutil/v4/net"
)

// ColetarInventario lê o hardware. O que falhar fica em branco: inventário
// parcial é melhor que nenhum. A parte específica de cada sistema está em
// inventario_linux.go, inventario_windows.go e inventario_darwin.go
func ColetarInventario() Inventario {
	inventario := hardware()

	inventario.Processador = processador()
	if memoria, err := mem.VirtualMemory(); err == nil {
		inventario.MemoriaTotal = int64(memoria.Total)
	}
	inventario.Interfaces = interfaces()
	// Windows já preenche pelo script WMI
	if inventario.Bateria == nil {
		inventario.Bateria = saudeBateria()
	}

	// a api recusa null onde espera lista
	if inventario.Memorias == nil {
		inventario.Memorias = []ModuloMemoria{}
	}
	if inventario.Gpus == nil {
		inventario.Gpus = []string{}
	}
	if inventario.DiscosFisicos == nil {
		inventario.DiscosFisicos = []DiscoFisico{}
	}
	if inventario.Monitores == nil {
		inventario.Monitores = []Monitor{}
	}
	return inventario
}

func processador() Processador {
	resultado := Processador{}

	if infos, err := cpu.Info(); err == nil && len(infos) > 0 {
		resultado.Modelo = strings.TrimSpace(infos[0].ModelName)
		resultado.FrequenciaMhz = infos[0].Mhz
	}
	resultado.Nucleos, _ = cpu.Counts(false)
	resultado.Threads, _ = cpu.Counts(true)

	return resultado
}

// interfaces físicas com IP; ignora loopback, desligadas e as que só têm
// endereço automático (fe80::, 169.254), como as virtuais do macOS
func interfaces() []InterfaceRede {
	lista := []InterfaceRede{}

	itens, err := gnet.Interfaces()
	if err != nil {
		return lista
	}

	for _, item := range itens {
		if item.HardwareAddr == "" || slices.Contains(item.Flags, "loopback") || !slices.Contains(item.Flags, "up") {
			continue
		}

		ips := []string{}
		for _, endereco := range item.Addrs {
			if !strings.HasPrefix(endereco.Addr, "fe80:") && !strings.HasPrefix(endereco.Addr, "169.254.") {
				ips = append(ips, endereco.Addr)
			}
		}
		if len(ips) == 0 {
			continue
		}

		lista = append(lista, InterfaceRede{Nome: item.Name, Mac: item.HardwareAddr, Ips: ips})
	}
	return lista
}

// executar roda um comando do sistema com limite de tempo; falha vira saída vazia
func executar(nome string, argumentos ...string) []byte {
	ctx, cancelar := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancelar()

	saida, err := exec.CommandContext(ctx, nome, argumentos...).Output()
	if err != nil {
		return nil
	}
	return saida
}

// valores que fabricantes deixam no lugar do dado real (comum em PC montado)
var semValor = []string{
	"to be filled by o.e.m.",
	"default string",
	"system serial number",
	"system product name",
	"system manufacturer",
	"not specified",
	"not available",
	"unknown",
	"none",
	"0",
}

func limpar(texto string) string {
	texto = strings.TrimSpace(texto)
	if slices.Contains(semValor, strings.ToLower(texto)) {
		return ""
	}
	return texto
}

// juntar une as partes preenchidas ("ASUSTeK", "PRIME B450M") → "ASUSTeK PRIME B450M"
func juntar(partes ...string) string {
	preenchidas := []string{}
	for _, parte := range partes {
		if parte = limpar(parte); parte != "" {
			preenchidas = append(preenchidas, parte)
		}
	}
	return strings.Join(preenchidas, " ")
}

// tamanhoEmBytes converte "16 GB" ou "8192 MB" em bytes; "empty" e "No Module Installed" viram 0
func tamanhoEmBytes(texto string) int64 {
	campos := strings.Fields(texto)
	if len(campos) != 2 {
		return 0
	}

	// macOS em pt-BR escreve "1,5 GB"
	valor, err := strconv.ParseFloat(strings.ReplaceAll(campos[0], ",", "."), 64)
	if err != nil {
		return 0
	}

	multiplicadores := map[string]float64{"KB": 1 << 10, "MB": 1 << 20, "GB": 1 << 30, "TB": 1 << 40}
	return int64(valor * multiplicadores[strings.ToUpper(campos[1])])
}

// velocidade pega o número de "3200 MT/s" ou "2667 MHz"
func velocidade(texto string) int {
	campos := strings.Fields(texto)
	if len(campos) == 0 {
		return 0
	}

	valor, _ := strconv.Atoi(campos[0])
	return valor
}
