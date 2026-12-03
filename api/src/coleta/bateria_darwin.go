package coleta

func bateria() *Bateria {
	return lerPmset(string(executar("pmset", "-g", "batt")))
}

func saudeBateria() *SaudeBateria {
	return lerIoregBateria(string(executar("ioreg", "-rn", "AppleSmartBattery")))
}
