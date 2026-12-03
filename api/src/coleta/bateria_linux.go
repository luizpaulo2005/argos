package coleta

const pastaEnergia = "/sys/class/power_supply"

func bateria() *Bateria {
	estado, _ := lerSysfsBateria(pastaEnergia)
	return estado
}

func saudeBateria() *SaudeBateria {
	_, saude := lerSysfsBateria(pastaEnergia)
	return saude
}
