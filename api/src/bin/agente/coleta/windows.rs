use std::{env, path::PathBuf, time::Duration};

use argos::protocolo::{Bateria, DiscoFisico, Inventario, ModuloMemoria, Monitor, SaudeBateria};
use serde_json::Value;
use windows_sys::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};

use super::{fabrica_pnp, juntar, limpar};

const WMI: &str = include_str!("inventario.ps1");

fn powershell() -> PathBuf {
    PathBuf::from(env::var_os("SystemRoot").unwrap_or_else(|| r"C:\Windows".into()))
        .join("System32/WindowsPowerShell/v1.0/powershell.exe")
}

async fn rodar(script: &str, limite: u64) -> Vec<u8> {
    super::super::capturar(
        powershell(),
        &["-NoProfile", "-NonInteractive", "-Command", script],
        Duration::from_secs(limite),
    )
    .await
    .unwrap_or_default()
}

fn campo(valor: &Value, nome: &str) -> String {
    limpar(valor[nome].as_str().unwrap_or_default())
}
fn numero(valor: &Value) -> i64 {
    valor
        .as_i64()
        .or_else(|| valor.as_str()?.parse().ok())
        .unwrap_or_default()
}

pub async fn hardware() -> Inventario {
    let dados: Value = serde_json::from_slice(&rodar(WMI, 20).await).unwrap_or_default();
    let sistema = &dados["sistema"];
    let bios = &dados["bios"];
    let placa = &dados["placa"];
    let atuais = numero(&dados["bateria"]["atual"]);
    let projeto = numero(&dados["bateria"]["projeto"]);
    let bateria = (atuais > 0 && projeto > 0).then(|| SaudeBateria {
        saude: atuais as f64 * 100.0 / projeto as f64,
        ciclos: dados["bateria"]["ciclos"].as_i64().unwrap_or(-1),
        capacidade_atual: atuais,
        capacidade_projeto: projeto,
    });
    let memorias = dados["memorias"]
        .as_array()
        .into_iter()
        .flatten()
        .map(|modulo| {
            let tipo = match numero(&modulo["SMBIOSMemoryType"]) {
                20 => "DDR",
                21 => "DDR2",
                24 => "DDR3",
                26 => "DDR4",
                27 => "LPDDR",
                28 => "LPDDR2",
                29 => "LPDDR3",
                30 => "LPDDR4",
                34 => "DDR5",
                35 => "LPDDR5",
                _ => "",
            };
            let configurada = numero(&modulo["ConfiguredClockSpeed"]);
            let mts = if configurada > 0 {
                configurada
            } else {
                numero(&modulo["Speed"])
            };
            ModuloMemoria {
                slot: campo(modulo, "DeviceLocator"),
                tamanho: numero(&modulo["Capacity"]),
                tipo: tipo.into(),
                velocidade_mts: mts,
                fabricante: campo(modulo, "Manufacturer"),
                modelo: campo(modulo, "PartNumber"),
                numero_serie: campo(modulo, "SerialNumber"),
            }
        })
        .collect();
    let discos_fisicos = dados["discos"]
        .as_array()
        .into_iter()
        .flatten()
        .map(|disco| {
            let bus = &disco["BusType"];
            let interface = bus.as_str().unwrap_or(match numero(bus) {
                1 => "SCSI",
                3 => "ATA",
                7 => "USB",
                8 => "RAID",
                10 => "SAS",
                11 => "SATA",
                12 => "SD",
                14 => "Virtual",
                17 => "NVMe",
                _ => "",
            });
            let midia = &disco["MediaType"];
            let tipo = if interface == "NVMe" {
                "NVMe"
            } else {
                midia.as_str().unwrap_or(match numero(midia) {
                    3 => "HDD",
                    4 => "SSD",
                    _ => "",
                })
            };
            DiscoFisico {
                modelo: campo(disco, "FriendlyName"),
                numero_serie: campo(disco, "SerialNumber"),
                tamanho: numero(&disco["Size"]),
                tipo: super::limitar(tipo, 32),
                interface: super::limitar(interface, 32),
            }
        })
        .collect();
    let gpus = dados["gpus"]
        .as_array()
        .into_iter()
        .flatten()
        .map(|gpu| campo(gpu, "Name"))
        .filter(|gpu| !gpu.is_empty())
        .collect();
    let monitores = dados["monitores"]
        .as_array()
        .into_iter()
        .flatten()
        .map(|monitor| Monitor {
            fabricante: fabrica_pnp(&campo(monitor, "Fabricante")),
            modelo: campo(monitor, "Modelo"),
            numero_serie: campo(monitor, "NumeroSerie"),
            resolucao: String::new(),
        })
        .collect();
    Inventario {
        fabricante: campo(sistema, "Manufacturer"),
        modelo: campo(sistema, "Model"),
        numero_serie: campo(bios, "SerialNumber"),
        placa_mae: juntar(campo(placa, "Manufacturer"), campo(placa, "Product")),
        bios: juntar(
            campo(bios, "Manufacturer"),
            campo(bios, "SMBIOSBIOSVersion"),
        ),
        memorias,
        discos_fisicos,
        gpus,
        monitores,
        bateria,
        ..Inventario::default()
    }
}

pub async fn bateria() -> Option<Bateria> {
    let mut estado = SYSTEM_POWER_STATUS::default();
    // O ponteiro aponta para uma estrutura válida durante toda a chamada Win32.
    if unsafe { GetSystemPowerStatus(&mut estado) } == 0
        || estado.BatteryFlag & 128 != 0
        || estado.BatteryLifePercent == 255
    {
        return None;
    }
    Some(Bateria {
        carga: estado.BatteryLifePercent.into(),
        carregando: estado.BatteryFlag & 8 != 0,
        na_tomada: estado.ACLineStatus == 1,
    })
}

pub async fn sensores_extras(sensores: &mut Vec<(String, f64)>) {
    if !sensores.is_empty() {
        return;
    }
    let saida = rodar(r"Get-CimInstance -Namespace root\wmi -ClassName MSAcpi_ThermalZoneTemperature -ErrorAction SilentlyContinue | ForEach-Object { $_.CurrentTemperature }", 4).await;
    for decikelvin in String::from_utf8_lossy(&saida)
        .lines()
        .filter_map(|linha| linha.trim().parse::<f64>().ok())
    {
        sensores.push(("thermalzone".into(), decikelvin / 10.0 - 273.15));
    }
}
