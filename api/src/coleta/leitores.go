package coleta

import (
	"encoding/json"
	"strconv"
	"strings"
)

// Leitores da saída de cada ferramenta do sistema. Ficam fora dos arquivos
// _linux/_windows/_darwin para o teste rodar em qualquer máquina.

// lerDmidecodeMemoria interpreta `dmidecode -t 17` (Linux): um bloco
// "Memory Device" por slot, vazio ou não
func lerDmidecodeMemoria(saida string) []ModuloMemoria {
	modulos := []ModuloMemoria{}

	blocos := strings.Split(saida, "Memory Device")
	for _, bloco := range blocos[1:] {
		campos := map[string]string{}
		for linha := range strings.SplitSeq(bloco, "\n") {
			if chave, valor, ok := strings.Cut(strings.TrimSpace(linha), ":"); ok {
				campos[chave] = strings.TrimSpace(valor)
			}
		}

		tamanho := tamanhoEmBytes(campos["Size"])
		if tamanho == 0 {
			continue
		}

		// velocidade configurada é a real; "Speed" é a máxima do pente
		mts := velocidade(campos["Configured Memory Speed"])
		if mts == 0 {
			mts = velocidade(campos["Speed"])
		}

		modulos = append(modulos, ModuloMemoria{
			Slot:          limpar(campos["Locator"]),
			Tamanho:       tamanho,
			Tipo:          limpar(campos["Type"]),
			VelocidadeMts: mts,
			Fabricante:    limpar(campos["Manufacturer"]),
			Modelo:        limpar(campos["Part Number"]),
			NumeroSerie:   limpar(campos["Serial Number"]),
		})
	}
	return modulos
}

// lerLspciGpus pega as placas de vídeo da saída do `lspci` (Linux)
func lerLspciGpus(saida string) []string {
	gpus := []string{}
	classes := []string{"VGA compatible controller: ", "3D controller: ", "Display controller: "}

	for linha := range strings.SplitSeq(saida, "\n") {
		for _, classe := range classes {
			if _, nome, ok := strings.Cut(linha, classe); ok {
				gpus = append(gpus, strings.TrimSpace(nome))
			}
		}
	}
	return gpus
}

// numero e verdadeiro aceitam número/booleano JSON ou texto: versões
// antigas do lsblk e do PowerShell devolvem tudo como string
func numero(valor any) int64 {
	switch v := valor.(type) {
	case float64:
		return int64(v)
	case string:
		n, _ := strconv.ParseInt(strings.TrimSpace(v), 10, 64)
		return n
	}
	return 0
}

func verdadeiro(valor any) bool {
	switch v := valor.(type) {
	case bool:
		return v
	case string:
		return v == "1" || v == "true"
	}
	return false
}

type lsblk struct {
	Dispositivos []struct {
		Nome       string `json:"name"`
		Modelo     string `json:"model"`
		Serie      string `json:"serial"`
		Tamanho    any    `json:"size"`
		Rotacional any    `json:"rota"`
		Transporte string `json:"tran"`
		Tipo       string `json:"type"`
	} `json:"blockdevices"`
}

// lerLsblk interpreta `lsblk -J -d -b -o NAME,MODEL,SERIAL,SIZE,ROTA,TRAN,TYPE` (Linux)
func lerLsblk(saida []byte) []DiscoFisico {
	discos := []DiscoFisico{}

	var dados lsblk
	if json.Unmarshal(saida, &dados) != nil {
		return discos
	}

	for _, dispositivo := range dados.Dispositivos {
		// zram e loop aparecem como "disk", mas são da memória/arquivos
		virtual := strings.HasPrefix(dispositivo.Nome, "zram") || strings.HasPrefix(dispositivo.Nome, "loop")
		tamanho := numero(dispositivo.Tamanho)
		if dispositivo.Tipo != "disk" || virtual || tamanho == 0 {
			continue
		}

		disco := DiscoFisico{
			Modelo:      limpar(dispositivo.Modelo),
			NumeroSerie: limpar(dispositivo.Serie),
			Tamanho:     tamanho,
			Tipo:        "SSD",
			Interface:   strings.ToUpper(dispositivo.Transporte),
		}
		if verdadeiro(dispositivo.Rotacional) {
			disco.Tipo = "HDD"
		}
		if dispositivo.Transporte == "nvme" {
			disco.Tipo, disco.Interface = "NVMe", "NVMe"
		}
		discos = append(discos, disco)
	}
	return discos
}

type itemArmazenamentoMac struct {
	Modelo string `json:"device_model"`
	Serie  string `json:"device_serial"`
	Bytes  int64  `json:"size_in_bytes"`
	// só no SATA: "Solid State" ou "Rotational"
	Midia string `json:"spsata_medium_type"`
}

type systemProfiler struct {
	Hardware []struct {
		Nome    string `json:"machine_name"`
		Modelo  string `json:"machine_model"`
		Serie   string `json:"serial_number"`
		BootRom string `json:"boot_rom_version"`
	} `json:"SPHardwareDataType"`
	Memoria []struct {
		// Apple Silicon: memória integrada, sem slots (_items vazio)
		Tamanho    string `json:"SPMemoryDataType"`
		Tipo       string `json:"dimm_type"`
		Fabricante string `json:"dimm_manufacturer"`
		// Mac Intel / Hackintosh: um item por slot
		Itens []struct {
			Slot       string `json:"_name"`
			Tamanho    string `json:"dimm_size"`
			Velocidade string `json:"dimm_speed"`
			Tipo       string `json:"dimm_type"`
			Fabricante string `json:"dimm_manufacturer"`
			Modelo     string `json:"dimm_part_number"`
			Serie      string `json:"dimm_serial_number"`
		} `json:"_items"`
	} `json:"SPMemoryDataType"`
	Video []struct {
		Modelo    string `json:"sppci_model"`
		Monitores []struct {
			Nome       string `json:"_name"`
			Serie      string `json:"_spdisplays_display-serial-number"`
			Pixels     string `json:"_spdisplays_pixels"`
			Fabricante string `json:"_spdisplays_display-vendor-id"`
			Produto    string `json:"_spdisplays_display-product-id"`
		} `json:"spdisplays_ndrvs"`
	} `json:"SPDisplaysDataType"`
	NVMe []struct {
		Itens []itemArmazenamentoMac `json:"_items"`
	} `json:"SPNVMeDataType"`
	Sata []struct {
		Itens []itemArmazenamentoMac `json:"_items"`
	} `json:"SPSerialATADataType"`
}

// lerSystemProfiler interpreta `system_profiler -json` (macOS)
func lerSystemProfiler(saida []byte) Inventario {
	inventario := Inventario{Fabricante: "Apple"}

	var dados systemProfiler
	if json.Unmarshal(saida, &dados) != nil {
		return inventario
	}

	if len(dados.Hardware) > 0 {
		hardware := dados.Hardware[0]
		inventario.Modelo = hardware.Nome
		if hardware.Modelo != "" {
			inventario.Modelo += " (" + hardware.Modelo + ")"
		}
		inventario.NumeroSerie = limpar(hardware.Serie)
		inventario.Bios = limpar(hardware.BootRom)
	}

	for _, memoria := range dados.Memoria {
		for _, item := range memoria.Itens {
			if tamanho := tamanhoEmBytes(item.Tamanho); tamanho > 0 {
				inventario.Memorias = append(inventario.Memorias, ModuloMemoria{
					Slot:          item.Slot,
					Tamanho:       tamanho,
					Tipo:          limpar(item.Tipo),
					VelocidadeMts: velocidade(item.Velocidade),
					Fabricante:    limpar(item.Fabricante),
					Modelo:        limpar(item.Modelo),
					NumeroSerie:   limpar(item.Serie),
				})
			}
		}

		if len(memoria.Itens) == 0 && memoria.Tamanho != "" {
			inventario.Memorias = append(inventario.Memorias, ModuloMemoria{
				Slot:       "Integrada",
				Tamanho:    tamanhoEmBytes(memoria.Tamanho),
				Tipo:       limpar(memoria.Tipo),
				Fabricante: limpar(memoria.Fabricante),
			})
		}
	}

	for _, video := range dados.Video {
		if video.Modelo != "" {
			inventario.Gpus = append(inventario.Gpus, video.Modelo)
		}

		for _, monitor := range video.Monitores {
			// o vendor-id é o mesmo código de fabricante do EDID, em hexadecimal
			fabricante := ""
			if codigo, err := strconv.ParseUint(monitor.Fabricante, 16, 16); err == nil {
				fabricante = fabricantePnp(uint16(codigo))
			}

			// sem nome no EDID o macOS devolve a chave interna "spdisplays_display";
			// nesse caso usa o código do produto (o mesmo do ID de hardware, ex: RGT5211)
			modelo := monitor.Nome
			if strings.HasPrefix(modelo, "spdisplays_") {
				modelo = strings.ToUpper(monitor.Produto)
			}

			inventario.Monitores = append(inventario.Monitores, Monitor{
				Fabricante:  fabricante,
				Modelo:      modelo,
				NumeroSerie: limpar(monitor.Serie),
				Resolucao:   strings.ReplaceAll(monitor.Pixels, " ", ""),
			})
		}
	}

	for _, controlador := range dados.NVMe {
		for _, item := range controlador.Itens {
			inventario.DiscosFisicos = append(inventario.DiscosFisicos, DiscoFisico{
				Modelo:      item.Modelo,
				NumeroSerie: limpar(item.Serie),
				Tamanho:     item.Bytes,
				Tipo:        "NVMe",
				Interface:   "NVMe",
			})
		}
	}

	for _, controlador := range dados.Sata {
		for _, item := range controlador.Itens {
			tipo := ""
			midia := strings.ToLower(item.Midia)
			if strings.Contains(midia, "solid") {
				tipo = "SSD"
			} else if strings.Contains(midia, "rotational") {
				tipo = "HDD"
			}

			inventario.DiscosFisicos = append(inventario.DiscosFisicos, DiscoFisico{
				Modelo:      item.Modelo,
				NumeroSerie: limpar(item.Serie),
				Tamanho:     item.Bytes,
				Tipo:        tipo,
				Interface:   "SATA",
			})
		}
	}
	return inventario
}

type wmi struct {
	Sistema struct {
		Manufacturer string
		Model        string
	}
	Bios struct {
		Manufacturer      string
		SMBIOSBIOSVersion string
		SerialNumber      string
	}
	Placa struct {
		Manufacturer string
		Product      string
	}
	Memorias []struct {
		DeviceLocator        string
		Capacity             int64
		SMBIOSMemoryType     int
		ConfiguredClockSpeed int
		Speed                int
		Manufacturer         string
		PartNumber           string
		SerialNumber         string
	}
	Gpus []struct {
		Name string
	}
	Discos []struct {
		FriendlyName string
		SerialNumber string
		Size         any
		MediaType    any
		BusType      any
	}
	Monitores []struct {
		Fabricante  string
		Modelo      string
		NumeroSerie string
	}
	// mWh; nulo em desktop
	Bateria struct {
		Atual   any
		Projeto any
		Ciclos  any
	}
}

// códigos SMBIOS do tipo de memória (Win32_PhysicalMemory.SMBIOSMemoryType)
var tiposMemoria = map[int]string{
	20: "DDR",
	21: "DDR2",
	24: "DDR3",
	26: "DDR4",
	27: "LPDDR",
	28: "LPDDR2",
	29: "LPDDR3",
	30: "LPDDR4",
	34: "DDR5",
	35: "LPDDR5",
}

// códigos do Get-PhysicalDisk (MSFT_PhysicalDisk.MediaType e .BusType)
var (
	midiasWindows      = map[int64]string{3: "HDD", 4: "SSD"}
	barramentosWindows = map[int64]string{1: "SCSI", 3: "ATA", 7: "USB", 8: "RAID", 10: "SAS", 11: "SATA", 12: "SD", 14: "Virtual", 17: "NVMe"}
)

// rotulo traduz um código numérico; se o PowerShell já mandou texto, usa o texto
func rotulo(valor any, rotulos map[int64]string) string {
	if texto, ok := valor.(string); ok {
		return limpar(texto)
	}
	return rotulos[numero(valor)]
}

// lerWmi interpreta o JSON do script PowerShell de inventario_windows.go
func lerWmi(saida []byte) Inventario {
	inventario := Inventario{}

	var dados wmi
	if json.Unmarshal(saida, &dados) != nil {
		return inventario
	}

	inventario.Fabricante = limpar(dados.Sistema.Manufacturer)
	inventario.Modelo = limpar(dados.Sistema.Model)
	inventario.NumeroSerie = limpar(dados.Bios.SerialNumber)
	inventario.PlacaMae = juntar(dados.Placa.Manufacturer, dados.Placa.Product)
	inventario.Bios = juntar(dados.Bios.Manufacturer, dados.Bios.SMBIOSBIOSVersion)

	for _, memoria := range dados.Memorias {
		mts := memoria.ConfiguredClockSpeed
		if mts == 0 {
			mts = memoria.Speed
		}

		inventario.Memorias = append(inventario.Memorias, ModuloMemoria{
			Slot:          limpar(memoria.DeviceLocator),
			Tamanho:       memoria.Capacity,
			Tipo:          tiposMemoria[memoria.SMBIOSMemoryType],
			VelocidadeMts: mts,
			Fabricante:    limpar(memoria.Manufacturer),
			Modelo:        limpar(memoria.PartNumber),
			NumeroSerie:   limpar(memoria.SerialNumber),
		})
	}

	for _, gpu := range dados.Gpus {
		if nome := strings.TrimSpace(gpu.Name); nome != "" {
			inventario.Gpus = append(inventario.Gpus, nome)
		}
	}

	for _, disco := range dados.Discos {
		interfaceDisco := rotulo(disco.BusType, barramentosWindows)
		tipo := rotulo(disco.MediaType, midiasWindows)
		if interfaceDisco == "NVMe" {
			tipo = "NVMe"
		}

		inventario.DiscosFisicos = append(inventario.DiscosFisicos, DiscoFisico{
			Modelo:      limpar(disco.FriendlyName),
			NumeroSerie: limpar(disco.SerialNumber),
			Tamanho:     numero(disco.Size),
			Tipo:        tipo,
			Interface:   interfaceDisco,
		})
	}

	for _, monitor := range dados.Monitores {
		inventario.Monitores = append(inventario.Monitores, Monitor{
			Fabricante:  nomeFabricante(limpar(monitor.Fabricante)),
			Modelo:      limpar(monitor.Modelo),
			NumeroSerie: limpar(monitor.NumeroSerie),
		})
	}

	inventario.Bateria = saudeDe(numero(dados.Bateria.Atual), numero(dados.Bateria.Projeto), int(numero(dados.Bateria.Ciclos)))
	return inventario
}
