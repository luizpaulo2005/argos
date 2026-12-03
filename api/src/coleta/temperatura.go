package coleta

import (
	"context"
	"strings"

	"github.com/shirou/gopsutil/v4/sensors"
)

// Famílias de sensor de CPU, da mais para a menos precisa; a primeira que
// existir na máquina vence (comparação em minúsculas)
var sensoresCpu = [][]string{
	{"coretemp_package", "x86_pkg_temp"},          // Linux Intel (pacote inteiro)
	{"k10temp", "zenpower"},                       // Linux AMD
	{"coretemp"},                                  // Linux Intel (núcleos)
	{"tdie"},                                      // Apple Silicon (PMU tdieN)
	{"tc0"},                                       // Mac Intel (SMC TC0D/TC0P/TC0H)
	{"cpu_thermal", "cpu-thermal", "soc_thermal"}, // ARM (Raspberry etc.)
	{"thermalzone", "thermal_zone", "acpitz"},     // zona ACPI (Windows e fallback Linux)
}

// temperaturaCpu devolve a CPU em °C, ou 0 se a máquina não informar
func temperaturaCpu() float64 {
	// Linux devolve a lista parcial junto com avisos de sensores ilegíveis
	lista, _ := sensors.TemperaturesWithContext(context.Background())
	return maiorTemperaturaCpu(lista)
}

// maiorTemperaturaCpu pega o sensor mais quente da família de CPU encontrada
func maiorTemperaturaCpu(lista []sensors.TemperatureStat) float64 {
	for _, familia := range sensoresCpu {
		maior := 0.0
		for _, sensor := range lista {
			// fora disso é sensor sem leitura (-22 °C) ou valor de calibração
			if sensor.Temperature <= 5 || sensor.Temperature >= 125 {
				continue
			}
			chave := strings.ToLower(sensor.SensorKey)
			for _, nome := range familia {
				if strings.Contains(chave, nome) {
					maior = max(maior, sensor.Temperature)
				}
			}
		}
		if maior > 0 {
			return maior
		}
	}
	return 0
}
