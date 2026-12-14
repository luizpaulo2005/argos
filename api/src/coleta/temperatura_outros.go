//go:build !windows

package coleta

// LibreHardwareMonitor só existe no Windows; Linux e Mac leem a CPU direto
func sensoresLhm() []sensorLhm {
	return nil
}
