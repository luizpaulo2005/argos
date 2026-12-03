package coleta

// Um único PowerShell devolve tudo em JSON; @() garante lista mesmo com 1 item.
// UTF-8 na saída para nomes com acento não virarem lixo. Os textos do monitor
// (WmiMonitorID) vêm como lista de códigos de caractere, por isso o Texto
const scriptWmi = `[Console]::OutputEncoding = [Text.Encoding]::UTF8
function Texto($codigos) { if ($codigos) { -join [char[]]($codigos | Where-Object { $_ -ne 0 }) } else { '' } }
@{
  sistema   = Get-CimInstance Win32_ComputerSystem | Select-Object Manufacturer, Model
  bios      = Get-CimInstance Win32_BIOS | Select-Object Manufacturer, SMBIOSBIOSVersion, SerialNumber
  placa     = Get-CimInstance Win32_BaseBoard | Select-Object -First 1 Manufacturer, Product
  memorias  = @(Get-CimInstance Win32_PhysicalMemory | Select-Object DeviceLocator, Capacity, SMBIOSMemoryType, ConfiguredClockSpeed, Speed, Manufacturer, PartNumber, SerialNumber)
  gpus      = @(Get-CimInstance Win32_VideoController | Select-Object Name)
  discos    = @(Get-PhysicalDisk | Select-Object FriendlyName, SerialNumber, Size, MediaType, BusType)
  bateria   = @{
    atual   = (Get-CimInstance -Namespace root\wmi -ClassName BatteryFullChargedCapacity -ErrorAction SilentlyContinue | Select-Object -First 1).FullChargedCapacity
    projeto = (Get-CimInstance -Namespace root\wmi -ClassName BatteryStaticData -ErrorAction SilentlyContinue | Select-Object -First 1).DesignedCapacity
    ciclos  = (Get-CimInstance -Namespace root\wmi -ClassName BatteryCycleCount -ErrorAction SilentlyContinue | Select-Object -First 1).CycleCount
  }
  monitores = @(Get-CimInstance -Namespace root\wmi -ClassName WmiMonitorID -ErrorAction SilentlyContinue | ForEach-Object {
    @{ Fabricante = Texto $_.ManufacturerName; Modelo = Texto $_.UserFriendlyName; NumeroSerie = Texto $_.SerialNumberID }
  })
} | ConvertTo-Json -Depth 3 -Compress`

func hardware() Inventario {
	return lerWmi(executar("powershell", "-NoProfile", "-NonInteractive", "-Command", scriptWmi))
}
