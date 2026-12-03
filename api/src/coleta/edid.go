package coleta

import (
	"bytes"
	"fmt"
	"strings"
)

// fabricantes mais comuns pelo código PNP de 3 letras do EDID; os demais
// aparecem como o próprio código
var fabricantesPnp = map[string]string{
	"ACR": "Acer",
	"AOC": "AOC",
	"APP": "Apple",
	"AUO": "AU Optronics",
	"AUS": "ASUS",
	"BNQ": "BenQ",
	"BOE": "BOE",
	"CMN": "Innolux",
	"DEL": "Dell",
	"GSM": "LG",
	"HPN": "HP",
	"HWP": "HP",
	"LEN": "Lenovo",
	"LGD": "LG Display",
	"PHL": "Philips",
	"SAM": "Samsung",
	"SDC": "Samsung Display",
	"SEC": "Samsung",
	"SHP": "Sharp",
	"VSC": "ViewSonic",
}

func nomeFabricante(codigo string) string {
	if nome, ok := fabricantesPnp[codigo]; ok {
		return nome
	}
	return codigo
}

// fabricantePnp decodifica os 2 bytes de fabricante do EDID (3 letras de 5 bits)
func fabricantePnp(codigo uint16) string {
	letra := func(deslocamento uint) byte {
		return byte(codigo>>deslocamento&0x1f) + 'A' - 1
	}
	return nomeFabricante(string([]byte{letra(10), letra(5), letra(0)}))
}

var cabecalhoEdid = []byte{0x00, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0x00}

// lerEdid interpreta o EDID: os 128 bytes que o monitor entrega pelo cabo
// com fabricante, modelo, número de série e resolução nativa
func lerEdid(edid []byte) (Monitor, bool) {
	if len(edid) < 128 || !bytes.Equal(edid[:8], cabecalhoEdid) {
		return Monitor{}, false
	}

	monitor := Monitor{Fabricante: fabricantePnp(uint16(edid[8])<<8 | uint16(edid[9]))}

	// 4 blocos de 18 bytes: o 1º costuma ser a resolução nativa; os outros, textos
	for inicio := 54; inicio < 126; inicio += 18 {
		bloco := edid[inicio : inicio+18]

		// bloco de resolução: começa com o clock de pixel (diferente de zero)
		if bloco[0] != 0 || bloco[1] != 0 {
			if monitor.Resolucao == "" {
				largura := int(bloco[2]) | int(bloco[4]&0xf0)<<4
				altura := int(bloco[5]) | int(bloco[7]&0xf0)<<4
				monitor.Resolucao = fmt.Sprintf("%dx%d", largura, altura)
			}
			continue
		}

		texto, _, _ := strings.Cut(string(bloco[5:]), "\n")
		switch bloco[3] {
		case 0xfc:
			monitor.Modelo = strings.TrimSpace(texto)
		case 0xff:
			monitor.NumeroSerie = limpar(texto)
		}
	}
	return monitor, true
}
