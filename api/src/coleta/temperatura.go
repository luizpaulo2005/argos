package coleta

import (
	"context"
	"encoding/json"
	"fmt"
	"os/exec"
	"slices"
	"strconv"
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

// Outros componentes (a CPU usa sensoresCpu): trecho da chave em minúsculas →
// nome no painel. porItem: um item por sensor (ex: cada NVMe), senão o maior
var outrosSensores = []struct {
	trecho, nome, tipo string
	porItem            bool
}{
	{"amdgpu", "GPU AMD", "gpu", false},     // Linux (edge/junction/mem)
	{"radeon", "GPU AMD", "gpu", false},     // Linux (driver antigo)
	{"nouveau", "GPU NVIDIA", "gpu", false}, // Linux (driver livre)
	{"tg0", "GPU", "gpu", false},            // Mac Intel (SMC TG0D/TG0P)
	{"nvme_composite", "NVMe", "disco", true},
	{"drivetemp", "Disco", "disco", true}, // SATA no Linux
	{"nand", "SSD", "disco", false},       // Apple Silicon
	{"th0p", "Disco", "disco", false},     // Mac Intel
	{"battery", "Bateria", "bateria", false},
	{"pch_", "Chipset", "outro", false},
	{"iwlwifi", "Wi-Fi", "outro", false},
}

// temperaturas lê os sensores e devolve uma linha por componente
func (c *Coletor) temperaturas() []Temperatura {
	// Linux devolve a lista parcial junto com avisos de sensores ilegíveis
	lista, _ := sensors.TemperaturesWithContext(context.Background())
	cpu, acpi := maiorTemperaturaCpu(lista)
	if lhm := cpuLhm(sensoresLhm()); lhm > 0 {
		cpu = lhm
	} else if acpi && !c.acpiConfiavel(cpu) {
		cpu = 0
	}
	return append(classificarTemperaturas(cpu, lista), gpusNvidia()...)
}

// A zona ACPI de muitas placas (ASUS etc.) devolve um valor fixo (~27,8 °C)
// que não é a CPU: só confia nela depois de vê-la mudar
func (c *Coletor) acpiConfiavel(valor float64) bool {
	if c.acpiInicial == 0 {
		c.acpiInicial = valor
	}
	c.acpiVariou = c.acpiVariou || valor != c.acpiInicial
	return c.acpiVariou
}

// sensorLhm é um sensor de temperatura do LibreHardwareMonitor
type sensorLhm struct {
	Name       string
	Identifier string
	Value      float64
}

// noLhm é um nó da árvore do data.json (computador → hardware → tipo → sensor)
type noLhm struct {
	Text     string
	SensorId string
	Type     string
	RawValue valorLhm
	Children []noLhm
}

// valorLhm aceita número ou o texto formatado no idioma do Windows
// ("33,0 °C"), como vem nas versões atuais; ilegível ou null vira 0
type valorLhm float64

func (v *valorLhm) UnmarshalJSON(dados []byte) error {
	texto := strings.Trim(string(dados), `"`)
	if campos := strings.Fields(texto); len(campos) > 0 {
		texto = campos[0]
	}
	if numero, err := strconv.ParseFloat(strings.ReplaceAll(texto, ",", "."), 64); err == nil {
		*v = valorLhm(numero)
	}
	return nil
}

// lerDataJsonLhm achata a árvore do data.json nos sensores de temperatura
func lerDataJsonLhm(dados []byte) []sensorLhm {
	var raiz noLhm
	if json.Unmarshal(dados, &raiz) != nil {
		return nil
	}
	var lista []sensorLhm
	var visitar func(no noLhm)
	visitar = func(no noLhm) {
		if no.Type == "Temperature" {
			lista = append(lista, sensorLhm{Name: no.Text, Identifier: no.SensorId, Value: float64(no.RawValue)})
		}
		for _, filho := range no.Children {
			visitar(filho)
		}
	}
	visitar(raiz)
	return lista
}

// cpuLhm escolhe a CPU entre os sensores do LibreHardwareMonitor: o pacote
// (Intel) ou Tctl/Tdie (AMD); senão o núcleo mais quente
func cpuLhm(lista []sensorLhm) float64 {
	maior := 0.0
	for _, sensor := range lista {
		valor := sensor.Value
		if !leituraValida(valor) || !(strings.HasPrefix(sensor.Identifier, "/intelcpu/") || strings.HasPrefix(sensor.Identifier, "/amdcpu/")) {
			continue
		}
		// "Distance to TjMax" também é do tipo temperatura, mas é a folga, não a leitura
		if strings.Contains(sensor.Name, "Distance") {
			continue
		}
		if sensor.Name == "CPU Package" || strings.Contains(sensor.Name, "Tctl/Tdie") {
			return valor
		}
		maior = max(maior, valor)
	}
	return maior
}

// fora disso é sensor sem leitura (-22 °C) ou valor de calibração
func leituraValida(celsius float64) bool {
	return celsius > 5 && celsius < 125
}

// classificarTemperaturas monta a lista; cpu já vem escolhida (0 = sem leitura)
func classificarTemperaturas(cpu float64, lista []sensors.TemperatureStat) []Temperatura {
	resultado := []Temperatura{}
	if cpu > 0 {
		resultado = append(resultado, Temperatura{Nome: "CPU", Tipo: "cpu", Valor: cpu})
	}

	for _, grupo := range outrosSensores {
		var valores []float64
		for _, sensor := range lista {
			if leituraValida(sensor.Temperature) && strings.Contains(strings.ToLower(sensor.SensorKey), grupo.trecho) {
				valores = append(valores, sensor.Temperature)
			}
		}
		if len(valores) == 0 {
			continue
		}
		if grupo.porItem && len(valores) > 1 {
			for i, valor := range valores {
				resultado = append(resultado, Temperatura{Nome: fmt.Sprintf("%s %d", grupo.nome, i+1), Tipo: grupo.tipo, Valor: valor})
			}
			continue
		}
		resultado = append(resultado, Temperatura{Nome: grupo.nome, Tipo: grupo.tipo, Valor: slices.Max(valores)})
	}
	return resultado
}

// gpusNvidia lê as placas NVIDIA pelo nvidia-smi, que vem com o driver
// (Windows e Linux); sem ele, nada
func gpusNvidia() []Temperatura {
	if _, err := exec.LookPath("nvidia-smi"); err != nil {
		return nil
	}
	return lerNvidiaSmi(string(executar("nvidia-smi", "--query-gpu=temperature.gpu", "--format=csv,noheader,nounits")))
}

// lerNvidiaSmi interpreta uma temperatura por linha (uma por placa)
func lerNvidiaSmi(saida string) []Temperatura {
	var valores []float64
	for linha := range strings.Lines(saida) {
		if valor, err := strconv.ParseFloat(strings.TrimSpace(linha), 64); err == nil && leituraValida(valor) {
			valores = append(valores, valor)
		}
	}

	var lista []Temperatura
	for i, valor := range valores {
		nome := "GPU NVIDIA"
		if len(valores) > 1 {
			nome = fmt.Sprintf("GPU NVIDIA %d", i+1)
		}
		lista = append(lista, Temperatura{Nome: nome, Tipo: "gpu", Valor: valor})
	}
	return lista
}

// temperaturaCpu devolve a CPU da lista em °C, ou 0 se a máquina não informar
func temperaturaCpu(lista []Temperatura) float64 {
	for _, item := range lista {
		if item.Tipo == "cpu" {
			return item.Valor
		}
	}
	return 0
}

// maiorTemperaturaCpu pega o sensor mais quente da família de CPU encontrada;
// acpi indica que veio da zona térmica (última família), que pode ser fixa
func maiorTemperaturaCpu(lista []sensors.TemperatureStat) (valor float64, acpi bool) {
	for i, familia := range sensoresCpu {
		maior := 0.0
		for _, sensor := range lista {
			// fora disso é sensor sem leitura (-22 °C) ou valor de calibração
			if !leituraValida(sensor.Temperature) {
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
			return maior, i == len(sensoresCpu)-1
		}
	}
	return 0, false
}
