package coleta

import (
	"io"
	"net/http"
	"time"
)

// O LHM tirou o WMI (dez/2025); sobrou o Remote Web Server. Configurado só em
// 127.0.0.1: em outro IP, sem senha, qualquer um da rede muda as ventoinhas
const urlLhm = "http://127.0.0.1:8085/data.json"

var clienteLhm = &http.Client{Timeout: 2 * time.Second}

// sensoresLhm lê o LibreHardwareMonitor (com o driver PawnIO lê a CPU de
// verdade); sem ele a conexão é recusada na hora e volta nil
func sensoresLhm() []sensorLhm {
	resposta, err := clienteLhm.Get(urlLhm)
	if err != nil {
		return nil
	}
	defer resposta.Body.Close()
	if resposta.StatusCode != http.StatusOK {
		return nil
	}
	dados, err := io.ReadAll(io.LimitReader(resposta.Body, 4<<20))
	if err != nil {
		return nil
	}
	return lerDataJsonLhm(dados)
}
