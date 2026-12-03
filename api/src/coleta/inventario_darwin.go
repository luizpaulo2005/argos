package coleta

func hardware() Inventario {
	return lerSystemProfiler(executar(
		"system_profiler", "-json",
		"SPHardwareDataType", "SPMemoryDataType", "SPDisplaysDataType",
		"SPNVMeDataType", "SPSerialATADataType",
	))
}
