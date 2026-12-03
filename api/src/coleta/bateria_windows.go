package coleta

import (
	"syscall"
	"unsafe"
)

// SYSTEM_POWER_STATUS (kernel32): leitura barata, sem PowerShell a cada coleta
type estadoEnergia struct {
	NaTomada      byte
	Indicadores   byte
	Carga         byte
	Economia      byte
	TempoRestante uint32
	TempoCompleto uint32
}

const (
	semBateria        = 128
	bateriaCarregando = 8
	cargaDesconhecida = 255
)

func bateria() *Bateria {
	var estado estadoEnergia
	ok, _, _ := syscall.NewLazyDLL("kernel32.dll").NewProc("GetSystemPowerStatus").Call(uintptr(unsafe.Pointer(&estado)))
	if ok == 0 || estado.Indicadores&semBateria != 0 || estado.Carga == cargaDesconhecida {
		return nil
	}
	return &Bateria{
		Carga:      float64(estado.Carga),
		Carregando: estado.Indicadores&bateriaCarregando != 0,
		NaTomada:   estado.NaTomada == 1,
	}
}

// no Windows a saúde vem do script WMI do inventário (lerWmi)
func saudeBateria() *SaudeBateria {
	return nil
}
