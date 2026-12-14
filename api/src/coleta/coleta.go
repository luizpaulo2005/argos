package coleta

import (
	"errors"
	"net"
	"net/url"
	"strings"
	"time"

	"github.com/shirou/gopsutil/v4/cpu"
	"github.com/shirou/gopsutil/v4/disk"
	"github.com/shirou/gopsutil/v4/host"
	"github.com/shirou/gopsutil/v4/load"
	"github.com/shirou/gopsutil/v4/mem"
	gnet "github.com/shirou/gopsutil/v4/net"
)

// Coletor guarda os contadores de rede da coleta anterior para calcular bytes/s
type Coletor struct {
	Versao     string
	rxAnterior uint64
	txAnterior uint64
	anterior   time.Time
	// zona ACPI: primeira leitura e se já mudou (descarta valor fixo)
	acpiInicial float64
	acpiVariou  bool
}

// partições virtuais que só poluem a lista de discos
var sistemasIgnorados = map[string]bool{
	"squashfs": true,
	"tmpfs":    true,
	"devtmpfs": true,
	"overlay":  true,
	// macOS: /dev e montagens automáticas
	"devfs":  true,
	"autofs": true,
	"nullfs": true,
}

// pontoIgnorado descarta os volumes internos do macOS (sistema, VM, Preboot,
// atualizações, assets do sistema). /System/Volumes/Data é onde ficam os
// arquivos do usuário e continua na lista
func pontoIgnorado(ponto string) bool {
	if ponto == "/System/Volumes/Data" {
		return false
	}
	return strings.HasPrefix(ponto, "/System/") ||
		strings.HasPrefix(ponto, "/private/var/") ||
		strings.HasPrefix(ponto, "/Library/Developer/CoreSimulator/")
}

func (c *Coletor) Coletar(servidor string) (Amostra, error) {
	info, err := host.Info()
	if err != nil {
		return Amostra{}, err
	}

	// mede durante 1s: mais preciso que comparar com a coleta anterior
	cpuUso, err := cpu.Percent(time.Second, false)
	if err != nil {
		return Amostra{}, err
	}
	if len(cpuUso) == 0 {
		return Amostra{}, errors.New("uso de CPU indisponível")
	}

	memoria, err := mem.VirtualMemory()
	if err != nil {
		return Amostra{}, err
	}

	listaTemperaturas := c.temperaturas()

	amostra := Amostra{
		Sistema: Sistema{
			Hostname:      info.Hostname,
			IP:            ipLocal(servidor),
			Sistema:       info.OS,
			Plataforma:    info.Platform,
			VersaoSistema: info.PlatformVersion,
			Kernel:        info.KernelVersion,
			Arquitetura:   info.KernelArch,
			VersaoAgente:  c.Versao,
		},
		CpuUso:       cpuUso[0],
		MemoriaUsada: int64(memoria.Used),
		MemoriaTotal: int64(memoria.Total),
		Uptime:       int64(info.Uptime),
		Discos:       discos(),
		// ponytail: série histórica (gráfico e alerta) só da CPU; os outros sensores
		// ficam só no retrato atual. Histórico por sensor se precisar
		Temperaturas:   listaTemperaturas,
		TemperaturaCpu: temperaturaCpu(listaTemperaturas),
		Bateria:        bateria(),
	}

	if swap, err := mem.SwapMemory(); err == nil {
		amostra.SwapUsada, amostra.SwapTotal = int64(swap.Used), int64(swap.Total)
	}
	if carga, err := load.Avg(); err == nil {
		amostra.Load1 = carga.Load1
	}

	if rede, err := gnet.IOCounters(false); err == nil && len(rede) > 0 {
		agora := time.Now()
		rx, tx := rede[0].BytesRecv, rede[0].BytesSent

		// contador zerado (reboot da interface) gera um ponto 0 em vez de um pico absurdo
		if !c.anterior.IsZero() && rx >= c.rxAnterior && tx >= c.txAnterior {
			segundos := agora.Sub(c.anterior).Seconds()
			amostra.RedeRecebidosBps = int64(float64(rx-c.rxAnterior) / segundos)
			amostra.RedeEnviadosBps = int64(float64(tx-c.txAnterior) / segundos)
		}
		c.rxAnterior, c.txAnterior, c.anterior = rx, tx, agora
	}

	return amostra, nil
}

// ponytail: no macOS "/" e "/System/Volumes/Data" aparecem os dois (mesmo container APFS); filtrar se incomodar
func discos() []Disco {
	lista := []Disco{}

	particoes, err := disk.Partitions(false)
	if err != nil {
		return lista
	}

	vistos := map[string]bool{}
	for _, particao := range particoes {
		if vistos[particao.Device] || sistemasIgnorados[particao.Fstype] || pontoIgnorado(particao.Mountpoint) {
			continue
		}
		vistos[particao.Device] = true

		uso, err := disk.Usage(particao.Mountpoint)
		if err != nil || uso.Total == 0 {
			continue
		}
		lista = append(lista, Disco{
			Ponto: particao.Mountpoint,
			Usado: int64(uso.Used),
			Total: int64(uso.Total),
		})
	}
	return lista
}

// ipLocal descobre o IP da interface usada para chegar na api.
// Dial UDP não envia pacote nenhum, só escolhe a rota.
func ipLocal(servidor string) string {
	endereco, err := url.Parse(servidor)
	if err != nil {
		return ""
	}

	porta := endereco.Port()
	if porta == "" {
		porta = "443"
	}

	conexao, err := net.Dial("udp", net.JoinHostPort(endereco.Hostname(), porta))
	if err != nil {
		return ""
	}
	defer conexao.Close()

	return conexao.LocalAddr().(*net.UDPAddr).IP.String()
}
