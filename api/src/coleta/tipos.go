package coleta

// Tipos enviados pelo agente e recebidos pela api (o mesmo struct nos dois lados)

type Sistema struct {
	Hostname      string `json:"hostname" minLength:"1" maxLength:"255"`
	IP            string `json:"ip" maxLength:"64"`
	Sistema       string `json:"sistema" maxLength:"64" doc:"linux, windows, darwin"`
	Plataforma    string `json:"plataforma" maxLength:"255"`
	VersaoSistema string `json:"versaoSistema" maxLength:"255"`
	Kernel        string `json:"kernel" maxLength:"255"`
	Arquitetura   string `json:"arquitetura" maxLength:"64"`
	VersaoAgente  string `json:"versaoAgente" maxLength:"64"`
}

type Disco struct {
	Ponto string `json:"ponto" doc:"Ponto de montagem (/, C:)"`
	Usado int64  `json:"usado" doc:"Bytes usados"`
	Total int64  `json:"total" doc:"Bytes totais"`
}

type Amostra struct {
	Sistema          Sistema `json:"sistema"`
	CpuUso           float64 `json:"cpuUso" doc:"Percentual de uso de CPU"`
	Load1            float64 `json:"load1"`
	MemoriaUsada     int64   `json:"memoriaUsada"`
	MemoriaTotal     int64   `json:"memoriaTotal"`
	SwapUsada        int64   `json:"swapUsada"`
	SwapTotal        int64   `json:"swapTotal"`
	RedeRecebidosBps int64   `json:"redeRecebidosBps" doc:"Bytes por segundo"`
	RedeEnviadosBps  int64   `json:"redeEnviadosBps" doc:"Bytes por segundo"`
	Uptime           int64   `json:"uptime" doc:"Segundos desde o boot"`
	Discos           []Disco `json:"discos" maxItems:"64"`
	TemperaturaCpu   float64 `json:"temperaturaCpu" required:"false" doc:"°C; 0 = sem sensor (agente 0.7.0+)"`
	// agente 1.1.0+
	Temperaturas []Temperatura `json:"temperaturas" maxItems:"32" required:"false" doc:"CPU, GPU, discos, bateria..."`
	Bateria      *Bateria      `json:"bateria,omitempty" required:"false" doc:"Ausente em dispositivo sem bateria"`
}

type Temperatura struct {
	Nome  string  `json:"nome" maxLength:"64"`
	Tipo  string  `json:"tipo" enum:"cpu,gpu,disco,bateria,outro"`
	Valor float64 `json:"valor" doc:"°C"`
}

// Bateria: estado a cada coleta (a saúde vai no inventário)
type Bateria struct {
	Carga      float64 `json:"carga" doc:"Percentual"`
	Carregando bool    `json:"carregando"`
	NaTomada   bool    `json:"naTomada"`
}

type SaudeBateria struct {
	Saude             float64 `json:"saude" doc:"% da capacidade original"`
	Ciclos            int     `json:"ciclos"`
	CapacidadeAtual   int64   `json:"capacidadeAtual" doc:"mAh ou mWh, conforme o sistema"`
	CapacidadeProjeto int64   `json:"capacidadeProjeto"`
}

// Inventário de hardware: muda pouco, o agente envia ao iniciar e a cada 6h

type Processador struct {
	Modelo        string  `json:"modelo" maxLength:"255"`
	Nucleos       int     `json:"nucleos" doc:"Núcleos físicos"`
	Threads       int     `json:"threads" doc:"Núcleos lógicos"`
	FrequenciaMhz float64 `json:"frequenciaMhz"`
}

type ModuloMemoria struct {
	Slot          string `json:"slot" maxLength:"255"`
	Tamanho       int64  `json:"tamanho" doc:"Bytes"`
	Tipo          string `json:"tipo" maxLength:"64" doc:"DDR4, DDR5, LPDDR5..."`
	VelocidadeMts int    `json:"velocidadeMts" doc:"MT/s"`
	Fabricante    string `json:"fabricante" maxLength:"255"`
	Modelo        string `json:"modelo" maxLength:"255" required:"false" doc:"Part number"`
	NumeroSerie   string `json:"numeroSerie" maxLength:"255" required:"false"`
}

type DiscoFisico struct {
	Modelo      string `json:"modelo" maxLength:"255"`
	NumeroSerie string `json:"numeroSerie" maxLength:"255"`
	Tamanho     int64  `json:"tamanho" doc:"Bytes"`
	Tipo        string `json:"tipo" maxLength:"32" doc:"NVMe, SSD ou HDD (vazio se o sistema não informar)"`
	Interface   string `json:"interface" maxLength:"32" doc:"NVMe, SATA, USB..."`
}

type Monitor struct {
	Fabricante  string `json:"fabricante" maxLength:"255"`
	Modelo      string `json:"modelo" maxLength:"255"`
	NumeroSerie string `json:"numeroSerie" maxLength:"255"`
	Resolucao   string `json:"resolucao" maxLength:"32" doc:"Resolução nativa, ex: 1920x1080 (vazio no Windows)"`
}

type InterfaceRede struct {
	Nome string   `json:"nome" maxLength:"255"`
	Mac  string   `json:"mac" maxLength:"64"`
	Ips  []string `json:"ips" maxItems:"32"`
}

type Inventario struct {
	Fabricante    string          `json:"fabricante" maxLength:"255"`
	Modelo        string          `json:"modelo" maxLength:"255"`
	NumeroSerie   string          `json:"numeroSerie" maxLength:"255"`
	PlacaMae      string          `json:"placaMae" maxLength:"255"`
	Bios          string          `json:"bios" maxLength:"255" doc:"BIOS/UEFI ou firmware (boot ROM no Mac)"`
	Processador   Processador     `json:"processador"`
	MemoriaTotal  int64           `json:"memoriaTotal"`
	Memorias      []ModuloMemoria `json:"memorias" maxItems:"64"`
	Gpus          []string        `json:"gpus" maxItems:"16"`
	Interfaces    []InterfaceRede `json:"interfaces" maxItems:"64"`
	DiscosFisicos []DiscoFisico   `json:"discosFisicos" maxItems:"64" required:"false" doc:"Agente 0.3.0+"`
	Monitores     []Monitor       `json:"monitores" maxItems:"16" required:"false" doc:"Agente 0.3.0+"`
	Bateria       *SaudeBateria   `json:"bateria,omitempty" required:"false" doc:"Agente 1.1.0+; ausente sem bateria"`
}

// Comando do painel que a api devolve na resposta das métricas (agente 0.5.0+)
type Comando struct {
	ID   string `json:"id"`
	Tipo string `json:"tipo" enum:"desligar,reiniciar,atualizar,reiniciar-agente"`
}

type RespostaMetricas struct {
	Comando *Comando `json:"comando,omitempty" doc:"Comando pendente para o agente executar"`
}
