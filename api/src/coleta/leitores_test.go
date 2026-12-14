package coleta

import (
	"os"
	"reflect"
	"testing"

	"github.com/shirou/gopsutil/v4/sensors"
)

const gb = int64(1 << 30)

func TestLerDmidecodeMemoria(t *testing.T) {
	saida := `# dmidecode 3.5
Handle 0x0040, DMI type 17, 92 bytes
Memory Device
	Size: 16 GB
	Locator: DIMM A1
	Type: DDR4
	Speed: 3200 MT/s
	Manufacturer: Kingston
	Serial Number: 1A2B3C4D
	Part Number: KF432C16BB/16
	Configured Memory Speed: 2666 MT/s

Handle 0x0041, DMI type 17, 92 bytes
Memory Device
	Size: No Module Installed
	Locator: DIMM A2
	Type: Unknown

Handle 0x0042, DMI type 17, 40 bytes
Memory Device
	Size: 8192 MB
	Locator: DIMM B1
	Type: DDR4
	Speed: 2400 MHz
	Manufacturer: Not Specified
	Serial Number: Not Specified
	Configured Memory Speed: Unknown
`
	esperado := []ModuloMemoria{
		{Slot: "DIMM A1", Tamanho: 16 * gb, Tipo: "DDR4", VelocidadeMts: 2666, Fabricante: "Kingston", Modelo: "KF432C16BB/16", NumeroSerie: "1A2B3C4D"},
		{Slot: "DIMM B1", Tamanho: 8 * gb, Tipo: "DDR4", VelocidadeMts: 2400},
	}

	if obtido := lerDmidecodeMemoria(saida); !reflect.DeepEqual(obtido, esperado) {
		t.Errorf("obteve %+v\nesperado %+v", obtido, esperado)
	}
}

func TestLerLspciGpus(t *testing.T) {
	saida := `00:00.0 Host bridge: Intel Corporation Device 4617
00:02.0 VGA compatible controller: Intel Corporation Alder Lake-N [UHD Graphics]
01:00.0 3D controller: NVIDIA Corporation GA107M [GeForce RTX 3050 Mobile]`

	esperado := []string{
		"Intel Corporation Alder Lake-N [UHD Graphics]",
		"NVIDIA Corporation GA107M [GeForce RTX 3050 Mobile]",
	}
	if obtido := lerLspciGpus(saida); !reflect.DeepEqual(obtido, esperado) {
		t.Errorf("obteve %v, esperado %v", obtido, esperado)
	}
}

func TestLerLsblk(t *testing.T) {
	// formato novo (números e booleanos) e antigo (tudo texto) misturados
	saida := []byte(`{"blockdevices": [
	  {"name": "nvme0n1", "model": "Samsung SSD 980 1TB", "serial": "S64ANS0T", "size": 1000204886016, "rota": false, "tran": "nvme", "type": "disk"},
	  {"name": "sda", "model": "ST2000DM008-2FR102 ", "serial": "ZFL1ABCD", "size": "2000398934016", "rota": "1", "tran": "sata", "type": "disk"},
	  {"name": "sdb", "model": "KINGSTON SA400S37", "serial": "50026B77", "size": 240057409536, "rota": false, "tran": "sata", "type": "disk"},
	  {"name": "zram0", "model": null, "serial": null, "size": 4294967296, "rota": false, "tran": null, "type": "disk"},
	  {"name": "loop0", "size": 104857600, "rota": false, "type": "loop"}
	]}`)

	esperado := []DiscoFisico{
		{Modelo: "Samsung SSD 980 1TB", NumeroSerie: "S64ANS0T", Tamanho: 1000204886016, Tipo: "NVMe", Interface: "NVMe"},
		{Modelo: "ST2000DM008-2FR102", NumeroSerie: "ZFL1ABCD", Tamanho: 2000398934016, Tipo: "HDD", Interface: "SATA"},
		{Modelo: "KINGSTON SA400S37", NumeroSerie: "50026B77", Tamanho: 240057409536, Tipo: "SSD", Interface: "SATA"},
	}
	if obtido := lerLsblk(saida); !reflect.DeepEqual(obtido, esperado) {
		t.Errorf("obteve %+v\nesperado %+v", obtido, esperado)
	}
}

// edidTeste monta um EDID com fabricante, resolução 2560x1440, modelo e série
func edidTeste() []byte {
	edid := make([]byte, 128)
	copy(edid, cabecalhoEdid)
	edid[8], edid[9] = 0x10, 0xac // "DEL"

	resolucao := edid[54:72]
	resolucao[0], resolucao[1] = 0x56, 0x5e // clock de pixel ≠ 0
	resolucao[2], resolucao[4] = 0x00, 0xa0 // 0xa00 = 2560
	resolucao[5], resolucao[7] = 0xa0, 0x50 // 0x5a0 = 1440

	texto := func(inicio int, tipo byte, valor string) {
		edid[inicio+3] = tipo
		copy(edid[inicio+5:inicio+18], valor+"\n            ")
	}
	texto(72, 0xfc, "DELL P2723DE")
	texto(90, 0xff, "7XK2Q93")
	return edid
}

func TestLerEdid(t *testing.T) {
	esperado := Monitor{Fabricante: "Dell", Modelo: "DELL P2723DE", NumeroSerie: "7XK2Q93", Resolucao: "2560x1440"}

	obtido, ok := lerEdid(edidTeste())
	if !ok || obtido != esperado {
		t.Errorf("obteve %+v (%v), esperado %+v", obtido, ok, esperado)
	}

	if _, ok := lerEdid([]byte{1, 2, 3}); ok {
		t.Error("EDID inválido deveria ser recusado")
	}
}

func TestLerSystemProfiler(t *testing.T) {
	// Apple Silicon: memória integrada sem _items, SSD NVMe, tela + monitor externo
	appleSilicon := []byte(`{
	  "SPDisplaysDataType": [{"sppci_model": "Apple M5", "spdisplays_ndrvs": [
	    {"_name": "Color LCD", "_spdisplays_display-serial-number": "fd626d62", "_spdisplays_pixels": "2940 x 1912", "_spdisplays_display-vendor-id": "610"},
	    {"_name": "LG FHD", "_spdisplays_display-serial-number": "63650", "_spdisplays_pixels": "1920 x 1080", "_spdisplays_display-vendor-id": "1e6d"},
	    {"_name": "spdisplays_display", "_spdisplays_display-serial-number": "401", "_spdisplays_pixels": "1920 x 1080", "_spdisplays_display-vendor-id": "48f4", "_spdisplays_display-product-id": "5211"}
	  ]}],
	  "SPHardwareDataType": [{"machine_name": "MacBook Air", "machine_model": "Mac17,3", "serial_number": "ABC123", "boot_rom_version": "20457.41.3"}],
	  "SPMemoryDataType": [{"dimm_manufacturer": "Samsung", "dimm_type": "LPDDR5", "SPMemoryDataType": "24 GB"}],
	  "SPNVMeDataType": [{"_items": [{"device_model": "APPLE SSD AP1024Z", "device_serial": "0763f0a4", "size_in_bytes": 1000555581440}]}],
	  "SPSerialATADataType": []
	}`)
	obtido := lerSystemProfiler(appleSilicon)
	esperado := Inventario{
		Fabricante:  "Apple",
		Modelo:      "MacBook Air (Mac17,3)",
		NumeroSerie: "ABC123",
		Bios:        "20457.41.3",
		Memorias:    []ModuloMemoria{{Slot: "Integrada", Tamanho: 24 * gb, Tipo: "LPDDR5", Fabricante: "Samsung"}},
		Gpus:        []string{"Apple M5"},
		Monitores: []Monitor{
			{Fabricante: "Apple", Modelo: "Color LCD", NumeroSerie: "fd626d62", Resolucao: "2940x1912"},
			{Fabricante: "LG", Modelo: "LG FHD", NumeroSerie: "63650", Resolucao: "1920x1080"},
			{Fabricante: "RGT", Modelo: "5211", NumeroSerie: "401", Resolucao: "1920x1080"},
		},
		DiscosFisicos: []DiscoFisico{{Modelo: "APPLE SSD AP1024Z", NumeroSerie: "0763f0a4", Tamanho: 1000555581440, Tipo: "NVMe", Interface: "NVMe"}},
	}
	if !reflect.DeepEqual(obtido, esperado) {
		t.Errorf("apple silicon: obteve %+v\nesperado %+v", obtido, esperado)
	}

	// Mac Intel / Hackintosh: um item por slot (vazio = "empty") e SSD SATA
	intel := lerSystemProfiler([]byte(`{
	  "SPMemoryDataType": [{"_items": [
	    {"_name": "BANK 0/ChannelA-DIMM0", "dimm_size": "8 GB", "dimm_speed": "2667 MHz", "dimm_type": "DDR4", "dimm_manufacturer": "Micron", "dimm_part_number": "8ATF1G64HZ-2G6", "dimm_serial_number": "1234ABCD"},
	    {"_name": "BANK 1/ChannelB-DIMM0", "dimm_size": "empty", "dimm_speed": "empty", "dimm_type": "empty"}
	  ]}],
	  "SPSerialATADataType": [{"_items": [{"device_model": "Samsung SSD 860 EVO 500GB", "device_serial": "S3Z1NB0K", "size_in_bytes": 500107862016, "spsata_medium_type": "Solid State"}]}]
	}`))
	memorias := []ModuloMemoria{{Slot: "BANK 0/ChannelA-DIMM0", Tamanho: 8 * gb, Tipo: "DDR4", VelocidadeMts: 2667, Fabricante: "Micron", Modelo: "8ATF1G64HZ-2G6", NumeroSerie: "1234ABCD"}}
	discos := []DiscoFisico{{Modelo: "Samsung SSD 860 EVO 500GB", NumeroSerie: "S3Z1NB0K", Tamanho: 500107862016, Tipo: "SSD", Interface: "SATA"}}
	if !reflect.DeepEqual(intel.Memorias, memorias) || !reflect.DeepEqual(intel.DiscosFisicos, discos) {
		t.Errorf("intel: obteve %+v / %+v", intel.Memorias, intel.DiscosFisicos)
	}
}

func TestLerWmi(t *testing.T) {
	saida := []byte(`{"sistema":{"Manufacturer":"Dell Inc.","Model":"OptiPlex 7090"},` +
		`"bios":{"Manufacturer":"Dell Inc.","SMBIOSBIOSVersion":"1.22.0","SerialNumber":"5XYZ123"},` +
		`"placa":{"Manufacturer":"Dell Inc.","Product":"0K0D22"},` +
		`"memorias":[{"DeviceLocator":"DIMM1","Capacity":17179869184,"SMBIOSMemoryType":26,"ConfiguredClockSpeed":3200,"Speed":3200,"Manufacturer":"Hynix  ","PartNumber":"HMA82GU6DJR8N-XN  ","SerialNumber":"21C3D4E5"}],` +
		`"gpus":[{"Name":"Intel(R) UHD Graphics 750"}],` +
		`"discos":[{"FriendlyName":"PC SN740 NVMe WD 512GB","SerialNumber":"E823_8FA6_BF53_0001.","Size":512110190592,"MediaType":4,"BusType":17},` +
		`{"FriendlyName":"ST1000DM010-2EP102","SerialNumber":"   Z9AB12CD","Size":1000204886016,"MediaType":3,"BusType":11}],` +
		`"monitores":[{"Fabricante":"DEL","Modelo":"DELL P2422H","NumeroSerie":"CN0ABC12"}]}`)

	esperado := Inventario{
		Fabricante:  "Dell Inc.",
		Modelo:      "OptiPlex 7090",
		NumeroSerie: "5XYZ123",
		PlacaMae:    "Dell Inc. 0K0D22",
		Bios:        "Dell Inc. 1.22.0",
		Memorias:    []ModuloMemoria{{Slot: "DIMM1", Tamanho: 16 * gb, Tipo: "DDR4", VelocidadeMts: 3200, Fabricante: "Hynix", Modelo: "HMA82GU6DJR8N-XN", NumeroSerie: "21C3D4E5"}},
		Gpus:        []string{"Intel(R) UHD Graphics 750"},
		DiscosFisicos: []DiscoFisico{
			{Modelo: "PC SN740 NVMe WD 512GB", NumeroSerie: "E823_8FA6_BF53_0001.", Tamanho: 512110190592, Tipo: "NVMe", Interface: "NVMe"},
			{Modelo: "ST1000DM010-2EP102", NumeroSerie: "Z9AB12CD", Tamanho: 1000204886016, Tipo: "HDD", Interface: "SATA"},
		},
		Monitores: []Monitor{{Fabricante: "Dell", Modelo: "DELL P2422H", NumeroSerie: "CN0ABC12"}},
	}
	if obtido := lerWmi(saida); !reflect.DeepEqual(obtido, esperado) {
		t.Errorf("obteve %+v\nesperado %+v", obtido, esperado)
	}
}

func TestMaiorTemperaturaCpu(t *testing.T) {
	sensor := func(chave string, valor float64) sensors.TemperatureStat {
		return sensors.TemperatureStat{SensorKey: chave, Temperature: valor}
	}
	casos := []struct {
		nome     string
		lista    []sensors.TemperatureStat
		esperado float64
		acpi     bool
	}{
		{"apple silicon ignora calibração e sensor sem leitura", []sensors.TemperatureStat{
			sensor("PMU tdie6", 42.2), sensor("PMU2 tdie3", 34.3), sensor("PMU tcal", 51.8),
			sensor("PMU tdev1", -22), sensor("gas gauge battery", 26), sensor("NAND CH0 temp", 35),
		}, 42.2, false},
		{"linux intel prefere o pacote aos núcleos e ao nvme", []sensors.TemperatureStat{
			sensor("coretemp_core_0", 61), sensor("coretemp_package_id_0", 58),
			sensor("nvme_composite", 70), sensor("acpitz", 40),
		}, 58, false},
		{"linux amd", []sensors.TemperatureStat{sensor("k10temp_tctl", 55.5), sensor("acpitz", 30)}, 55.5, false},
		{"mac intel", []sensors.TemperatureStat{sensor("TC0P", 48), sensor("TG0D", 60), sensor("TA0P", 0)}, 48, false},
		{"windows zona acpi", []sensors.TemperatureStat{sensor(`ACPI\ThermalZone\TZ00_0`, 27.8)}, 27.8, true},
		{"sem sensor de cpu", []sensors.TemperatureStat{sensor("nvme_composite", 40)}, 0, false},
		{"sem sensores", nil, 0, false},
	}
	for _, caso := range casos {
		if obtido, acpi := maiorTemperaturaCpu(caso.lista); obtido != caso.esperado || acpi != caso.acpi {
			t.Errorf("%s: obteve %v (acpi %v), esperado %v (acpi %v)", caso.nome, obtido, acpi, caso.esperado, caso.acpi)
		}
	}
}

func TestAcpiConfiavel(t *testing.T) {
	var c Coletor
	for range 3 {
		if c.acpiConfiavel(27.8) {
			t.Fatal("valor fixo não deveria ser confiável")
		}
	}
	if !c.acpiConfiavel(31) || !c.acpiConfiavel(27.8) {
		t.Error("depois de variar uma vez deveria continuar confiável")
	}
}

func TestCpuLhm(t *testing.T) {
	intel := []sensorLhm{
		{"Core #1", "/intelcpu/0/temperature/0", 41},
		{"Core #1 Distance to TjMax", "/intelcpu/0/temperature/10", 64},
		{"CPU Package", "/intelcpu/0/temperature/20", 39},
		{"GPU Core", "/gpu-nvidia/0/temperature/0", 50},
	}
	if obtido := cpuLhm(intel); obtido != 39 {
		t.Errorf("intel deveria usar o pacote: %v", obtido)
	}
	semPacote := []sensorLhm{
		{"Core #1", "/intelcpu/0/temperature/0", 41},
		{"Core #2", "/intelcpu/0/temperature/1", 45},
		{"Core #1 Distance to TjMax", "/intelcpu/0/temperature/10", 64},
	}
	if obtido := cpuLhm(semPacote); obtido != 45 {
		t.Errorf("sem pacote deveria usar o núcleo mais quente: %v", obtido)
	}
	if obtido := cpuLhm([]sensorLhm{{"Core (Tctl/Tdie)", "/amdcpu/0/temperature/2", 55.5}}); obtido != 55.5 {
		t.Errorf("amd: %v", obtido)
	}
	dataJson := `{"id":0,"Text":"Sensor","Children":[{"id":1,"Text":"STRIX","Children":[
		{"id":2,"Text":"Intel Core Ultra 7","HardwareId":"/intelcpu/0","Children":[
			{"id":3,"Text":"Temperatures","Children":[
				{"id":4,"Text":"Core #1","SensorId":"/intelcpu/0/temperature/0","Type":"Temperature","Value":"41,0 °C","RawValue":41.0,"Children":[]},
				{"id":5,"Text":"CPU Package","SensorId":"/intelcpu/0/temperature/20","Type":"Temperature","Value":"39,0 °C","RawValue":"39,0 °C","Children":[]},
				{"id":6,"Text":"Core #2","SensorId":"/intelcpu/0/temperature/1","Type":"Temperature","Value":"-","RawValue":null,"Children":[]}]},
			{"id":7,"Text":"Load","Children":[
				{"id":8,"Text":"CPU Total","SensorId":"/intelcpu/0/load/0","Type":"Load","Value":"12,0 %","RawValue":12.0,"Children":[]}]}]}]}]}`
	sensores := lerDataJsonLhm([]byte(dataJson))
	if len(sensores) != 3 || sensores[1] != (sensorLhm{"CPU Package", "/intelcpu/0/temperature/20", 39}) {
		t.Errorf("data.json: %+v", sensores)
	}
	if obtido := cpuLhm(sensores); obtido != 39 {
		t.Errorf("data.json deveria dar o pacote: %v", obtido)
	}
	if lerDataJsonLhm([]byte("<html>")) != nil {
		t.Error("resposta inválida deveria ser nil")
	}

	// sem PawnIO o LHM devolve 0 nos núcleos
	if obtido := cpuLhm([]sensorLhm{{"CPU Package", "/intelcpu/0/temperature/20", 0}}); obtido != 0 {
		t.Errorf("sem driver deveria ser 0: %v", obtido)
	}
}

func TestPontoIgnorado(t *testing.T) {
	casos := []struct {
		ponto    string
		ignorado bool
	}{
		{"/", false},
		{"/System/Volumes/Data", false},
		{"/Volumes/MacintoshHD", false},
		{"/home", false},
		{"C:", false},
		{"/System/Volumes/Preboot", true},
		{"/System/Volumes/Update/mnt1", true},
		{"/System/Library/AssetsV2/com_apple_MobileAsset_PKITrustStore/x.asset/.AssetData", true},
	}
	for _, caso := range casos {
		if obtido := pontoIgnorado(caso.ponto); obtido != caso.ignorado {
			t.Errorf("pontoIgnorado(%q) = %v", caso.ponto, obtido)
		}
	}
}

func TestLerPmset(t *testing.T) {
	naBateria := "Now drawing from 'Battery Power'\n -InternalBattery-0 (id=23920739)\t77%; discharging; 8:25 remaining present: true\n"
	if obtido := lerPmset(naBateria); !reflect.DeepEqual(obtido, &Bateria{Carga: 77}) {
		t.Errorf("na bateria: %+v", obtido)
	}
	carregando := "Now drawing from 'AC Power'\n -InternalBattery-0 (id=1)\t85%; charging; 0:45 remaining present: true\n"
	if obtido := lerPmset(carregando); !reflect.DeepEqual(obtido, &Bateria{Carga: 85, Carregando: true, NaTomada: true}) {
		t.Errorf("carregando: %+v", obtido)
	}
	if obtido := lerPmset("Now drawing from 'AC Power'\n"); obtido != nil {
		t.Errorf("Mac sem bateria deveria ser nil: %+v", obtido)
	}
}

func TestLerIoregBateria(t *testing.T) {
	// Apple Silicon: MaxCapacity percentual, capacidade real dentro de BatteryData
	saida := `  |   "MaxCapacity" = 100
  |   "CycleCount" = 29
  |   "BatteryData" = {"AppleRawMaxCapacity"=4640,"DesignCapacity"=4629,"CycleCount"=29}
  |   "IOReportLegend" = ({"IOReportChannels"=((1,2,"BatteryCycleCount"))})`
	esperado := &SaudeBateria{Saude: 100, Ciclos: 29, CapacidadeAtual: 4640, CapacidadeProjeto: 4629}
	if obtido := lerIoregBateria(saida); !reflect.DeepEqual(obtido, esperado) {
		t.Errorf("obteve %+v", obtido)
	}
	if lerIoregBateria("") != nil {
		t.Error("sem bateria deveria ser nil")
	}
}

func TestLerSysfsBateria(t *testing.T) {
	raiz := t.TempDir()
	pasta := raiz + "/BAT0"
	_ = os.Mkdir(pasta, 0o755)
	for arquivo, valor := range map[string]string{
		"capacity": "64", "status": "Charging", "cycle_count": "312",
		"energy_full": "45000000", "energy_full_design": "50000000",
	} {
		_ = os.WriteFile(pasta+"/"+arquivo, []byte(valor+"\n"), 0o644)
	}

	estado, saude := lerSysfsBateria(raiz)
	if !reflect.DeepEqual(estado, &Bateria{Carga: 64, Carregando: true, NaTomada: true}) {
		t.Errorf("estado: %+v", estado)
	}
	if !reflect.DeepEqual(saude, &SaudeBateria{Saude: 90, Ciclos: 312, CapacidadeAtual: 45000, CapacidadeProjeto: 50000}) {
		t.Errorf("saúde: %+v", saude)
	}
	if estado, saude := lerSysfsBateria(t.TempDir()); estado != nil || saude != nil {
		t.Error("desktop sem bateria deveria ser nil")
	}
}

func TestClassificarTemperaturas(t *testing.T) {
	sensor := func(chave string, valor float64) sensors.TemperatureStat {
		return sensors.TemperatureStat{SensorKey: chave, Temperature: valor}
	}
	linux := []sensors.TemperatureStat{
		sensor("coretemp_package_id_0", 58), sensor("coretemp_core_0", 61),
		sensor("amdgpu_edge", 50), sensor("amdgpu_junction", 55),
		sensor("nvme_composite", 40), sensor("nvme_sensor_1", 41), sensor("nvme_composite", 44),
		sensor("iwlwifi_1", 39),
	}
	esperado := []Temperatura{
		{Nome: "CPU", Tipo: "cpu", Valor: 58},
		{Nome: "GPU AMD", Tipo: "gpu", Valor: 55},
		{Nome: "NVMe 1", Tipo: "disco", Valor: 40},
		{Nome: "NVMe 2", Tipo: "disco", Valor: 44},
		{Nome: "Wi-Fi", Tipo: "outro", Valor: 39},
	}
	if obtido := classificarTemperaturas(58, linux); !reflect.DeepEqual(obtido, esperado) {
		t.Errorf("linux: obteve %+v", obtido)
	}

	appleSilicon := []sensors.TemperatureStat{
		sensor("PMU tdie6", 42.2), sensor("PMU tcal", 51.8), sensor("NAND CH0 temp", 35), sensor("gas gauge battery", 26),
	}
	esperado = []Temperatura{
		{Nome: "CPU", Tipo: "cpu", Valor: 42.2},
		{Nome: "SSD", Tipo: "disco", Valor: 35},
		{Nome: "Bateria", Tipo: "bateria", Valor: 26},
	}
	if obtido := classificarTemperaturas(42.2, appleSilicon); !reflect.DeepEqual(obtido, esperado) {
		t.Errorf("apple silicon: obteve %+v", obtido)
	}
}

func TestLerNvidiaSmi(t *testing.T) {
	if obtido := lerNvidiaSmi("63\n"); !reflect.DeepEqual(obtido, []Temperatura{{Nome: "GPU NVIDIA", Tipo: "gpu", Valor: 63}}) {
		t.Errorf("uma placa: %+v", obtido)
	}
	if obtido := lerNvidiaSmi("63\n71\n"); len(obtido) != 2 || obtido[1].Nome != "GPU NVIDIA 2" {
		t.Errorf("duas placas: %+v", obtido)
	}
}
