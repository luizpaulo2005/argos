package coleta

import gowmi "github.com/yusufpapurcu/wmi"

// sensoresLhm lê o WMI que o LibreHardwareMonitor publica enquanto roda (com o
// driver PawnIO lê a CPU de verdade); sem ele o namespace não existe e volta nil
func sensoresLhm() []sensorLhm {
	var lista []sensorLhm
	if err := gowmi.QueryNamespace("SELECT Name, Identifier, Value FROM Sensor WHERE SensorType = 'Temperature'", &lista, `root\LibreHardwareMonitor`); err != nil {
		return nil
	}
	return lista
}
