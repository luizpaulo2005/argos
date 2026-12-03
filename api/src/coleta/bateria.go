package coleta

import (
	"math"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
)

// lerPmset interpreta `pmset -g batt` (macOS); nil = Mac sem bateria
//
//	Now drawing from 'Battery Power'
//	 -InternalBattery-0 (id=23920739)	77%; discharging; 8:25 remaining present: true
func lerPmset(saida string) *Bateria {
	partes := regexp.MustCompile(`InternalBattery.*?\t(\d+)%;\s*([^;]+);`).FindStringSubmatch(saida)
	if partes == nil {
		return nil
	}
	carga, _ := strconv.ParseFloat(partes[1], 64)
	return &Bateria{
		Carga:      carga,
		Carregando: strings.TrimSpace(partes[2]) == "charging",
		NaTomada:   strings.Contains(saida, "'AC Power'"),
	}
}

// lerIoregBateria interpreta `ioreg -rn AppleSmartBattery` (macOS). As chaves
// aparecem como "Chave" = 1 (topo) ou "Chave"=1 (dentro de BatteryData)
func lerIoregBateria(saida string) *SaudeBateria {
	valor := func(chave string) int64 {
		partes := regexp.MustCompile(`"` + chave + `" ?= ?(\d+)`).FindStringSubmatch(saida)
		if partes == nil {
			return 0
		}
		numero, _ := strconv.ParseInt(partes[1], 10, 64)
		return numero
	}

	projeto := valor("DesignCapacity")
	if projeto == 0 {
		return nil
	}
	// Apple Silicon: MaxCapacity é percentual; a capacidade real fica em AppleRawMaxCapacity
	atual := valor("AppleRawMaxCapacity")
	if atual == 0 {
		atual = valor("MaxCapacity")
	}
	return saudeDe(atual, projeto, int(valor("CycleCount")))
}

// lerSysfsBateria lê /sys/class/power_supply (Linux): energy_* em µWh ou charge_* em µAh
func lerSysfsBateria(raiz string) (*Bateria, *SaudeBateria) {
	pastas, _ := filepath.Glob(filepath.Join(raiz, "BAT*"))
	if len(pastas) == 0 {
		return nil, nil
	}
	pasta := pastas[0]
	ler := func(arquivo string) string {
		conteudo, _ := os.ReadFile(filepath.Join(pasta, arquivo))
		return strings.TrimSpace(string(conteudo))
	}
	numero := func(arquivo string) int64 {
		valor, _ := strconv.ParseInt(ler(arquivo), 10, 64)
		return valor
	}

	carga, _ := strconv.ParseFloat(ler("capacity"), 64)
	situacao := ler("status")
	estado := &Bateria{
		Carga:      carga,
		Carregando: situacao == "Charging",
		// Full e "Not charging" também são na tomada
		NaTomada: situacao != "Discharging" && situacao != "",
	}

	atual, projeto := numero("energy_full"), numero("energy_full_design")
	if projeto == 0 {
		atual, projeto = numero("charge_full"), numero("charge_full_design")
	}
	// µWh/µAh → mWh/mAh
	return estado, saudeDe(atual/1000, projeto/1000, int(numero("cycle_count")))
}

func saudeDe(atual, projeto int64, ciclos int) *SaudeBateria {
	if atual <= 0 || projeto <= 0 {
		return nil
	}
	// bateria nova pode passar um pouco do projeto: 100% no máximo, como o macOS mostra
	saude := math.Min(100, math.Round(float64(atual)/float64(projeto)*1000)/10)
	return &SaudeBateria{Saude: saude, Ciclos: ciclos, CapacidadeAtual: atual, CapacidadeProjeto: projeto}
}
