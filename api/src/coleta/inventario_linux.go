package coleta

import (
	"os"
	"path/filepath"
	"strings"
)

// lerDmi lê /sys/class/dmi/id; o número de série só é legível como root
// (o agente roda como root)
func lerDmi(nome string) string {
	conteudo, _ := os.ReadFile("/sys/class/dmi/id/" + nome)
	return limpar(string(conteudo))
}

// monitores conectados, pelo EDID que o kernel expõe por saída de vídeo
func monitores() []Monitor {
	lista := []Monitor{}

	arquivos, _ := filepath.Glob("/sys/class/drm/card*-*/edid")
	for _, arquivo := range arquivos {
		status, _ := os.ReadFile(filepath.Join(filepath.Dir(arquivo), "status"))
		if strings.TrimSpace(string(status)) != "connected" {
			continue
		}

		edid, _ := os.ReadFile(arquivo)
		if monitor, ok := lerEdid(edid); ok {
			lista = append(lista, monitor)
		}
	}
	return lista
}

// ponytail: sem dmidecode/lspci instalados, memórias e vídeo ficam vazios
func hardware() Inventario {
	return Inventario{
		Fabricante:    lerDmi("sys_vendor"),
		Modelo:        lerDmi("product_name"),
		NumeroSerie:   lerDmi("product_serial"),
		PlacaMae:      juntar(lerDmi("board_vendor"), lerDmi("board_name")),
		Bios:          juntar(lerDmi("bios_vendor"), lerDmi("bios_version")),
		Memorias:      lerDmidecodeMemoria(string(executar("dmidecode", "-t", "17"))),
		Gpus:          lerLspciGpus(string(executar("lspci"))),
		DiscosFisicos: lerLsblk(executar("lsblk", "-J", "-d", "-b", "-o", "NAME,MODEL,SERIAL,SIZE,ROTA,TRAN,TYPE")),
		Monitores:     monitores(),
	}
}
