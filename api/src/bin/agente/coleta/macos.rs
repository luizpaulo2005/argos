use std::{io::Cursor, time::Duration};

use argos::protocolo::{Bateria, DiscoFisico, Inventario, ModuloMemoria, Monitor, SaudeBateria};
use serde_json::Value;

use super::{codigo_pnp, juntar, limpar, texto};

fn campo(valor: &Value, nome: &str) -> String {
    limpar(valor[nome].as_str().unwrap_or_default())
}

fn lista<'a>(valor: &'a Value, nome: &str) -> impl Iterator<Item = &'a Value> + use<'a> {
    valor[nome].as_array().into_iter().flatten()
}

pub async fn hardware() -> Inventario {
    let (saida, bateria) = tokio::join!(
        super::super::capturar(
            "/usr/sbin/system_profiler",
            &[
                "-json",
                "SPHardwareDataType",
                "SPMemoryDataType",
                "SPDisplaysDataType",
                "SPNVMeDataType",
                "SPSerialATADataType",
            ],
            Duration::from_secs(25)
        ),
        saude()
    );
    let dados: Value = serde_json::from_slice(&saida.unwrap_or_default()).unwrap_or_default();
    let hardware = &dados["SPHardwareDataType"][0];
    let id = campo(hardware, "machine_model");
    let modelo = juntar(
        campo(hardware, "machine_name"),
        if id.is_empty() { id } else { format!("({id})") },
    );
    let mut memoria = Vec::new();
    for grupo in lista(&dados, "SPMemoryDataType") {
        for item in lista(grupo, "_items") {
            let tamanho = bytes(&campo(item, "dimm_size"));
            if tamanho == 0 {
                continue;
            }
            memoria.push(ModuloMemoria {
                slot: campo(item, "_name"),
                tamanho,
                tipo: super::limitar(&campo(item, "dimm_type"), 64),
                velocidade_mts: campo(item, "dimm_speed")
                    .split_whitespace()
                    .next()
                    .and_then(|n| n.parse().ok())
                    .unwrap_or_default(),
                fabricante: campo(item, "dimm_manufacturer"),
                modelo: campo(item, "dimm_part_number"),
                numero_serie: campo(item, "dimm_serial_number"),
            });
        }
        let tamanho = bytes(&campo(grupo, "SPMemoryDataType"));
        if lista(grupo, "_items").next().is_none() && tamanho > 0 {
            memoria.push(ModuloMemoria {
                slot: "Integrada".into(),
                tamanho,
                tipo: super::limitar(&campo(grupo, "dimm_type"), 64),
                fabricante: campo(grupo, "dimm_manufacturer"),
                ..ModuloMemoria::default()
            });
        }
    }
    let mut gpus = Vec::new();
    let mut monitores = Vec::new();
    for saida in lista(&dados, "SPDisplaysDataType") {
        let gpu = campo(saida, "sppci_model");
        if !gpu.is_empty() {
            gpus.push(gpu);
        }
        for monitor in lista(saida, "spdisplays_ndrvs") {
            let codigo = campo(monitor, "_spdisplays_display-vendor-id");
            let fabricante = u16::from_str_radix(codigo.trim_start_matches("0x"), 16)
                .ok()
                .map(codigo_pnp)
                .unwrap_or_default();
            let nome = campo(monitor, "_name");
            let modelo = if nome.starts_with("spdisplays_") {
                campo(monitor, "_spdisplays_display-product-id").to_uppercase()
            } else {
                nome
            };
            monitores.push(Monitor {
                fabricante,
                modelo,
                numero_serie: campo(monitor, "_spdisplays_display-serial-number"),
                resolucao: super::limitar(
                    &campo(monitor, "_spdisplays_pixels").replace(' ', ""),
                    32,
                ),
            });
        }
    }
    let mut discos_fisicos = Vec::new();
    for (categoria, interface) in [("SPNVMeDataType", "NVMe"), ("SPSerialATADataType", "SATA")] {
        for item in lista(&dados, categoria).flat_map(|controlador| lista(controlador, "_items")) {
            let meio = campo(item, "spsata_medium_type").to_ascii_lowercase();
            let tipo = if interface == "NVMe" {
                "NVMe"
            } else if meio.contains("solid") {
                "SSD"
            } else if meio.contains("rotational") {
                "HDD"
            } else {
                ""
            };
            discos_fisicos.push(DiscoFisico {
                modelo: campo(item, "device_model"),
                numero_serie: campo(item, "device_serial"),
                tamanho: item["size_in_bytes"].as_i64().unwrap_or_default(),
                tipo: tipo.into(),
                interface: interface.into(),
            });
        }
    }
    Inventario {
        fabricante: "Apple".into(),
        modelo,
        numero_serie: campo(hardware, "serial_number"),
        bios: campo(hardware, "boot_rom_version"),
        memorias: memoria,
        monitores,
        gpus,
        discos_fisicos,
        bateria,
        ..Inventario::default()
    }
}

fn bytes(valor: &str) -> i64 {
    let mut partes = valor.split_whitespace();
    let quantidade = partes
        .next()
        .and_then(|n| n.replace(',', ".").parse::<f64>().ok())
        .unwrap_or_default();
    let unidade = match partes.next() {
        Some("MB") => 1024_i64.pow(2),
        Some("GB") => 1024_i64.pow(3),
        Some("TB") => 1024_i64.pow(4),
        _ => 0,
    };
    (quantidade * unidade as f64) as i64
}

pub async fn bateria() -> Option<Bateria> {
    let dados = texto("/usr/bin/pmset", &["-g", "batt"]).await;
    for linha in dados.lines() {
        let Some((anterior, estado)) = linha.split_once('%') else {
            continue;
        };
        let carga = anterior.split_whitespace().last()?.parse::<f64>().ok()?;
        return Some(Bateria {
            carga,
            carregando: estado.trim().starts_with("; charging;"),
            na_tomada: dados.contains("AC Power"),
        });
    }
    None
}

async fn saude() -> Option<SaudeBateria> {
    let xml = super::super::capturar(
        "/usr/sbin/ioreg",
        &["-a", "-r", "-n", "AppleSmartBattery"],
        Duration::from_secs(5),
    )
    .await
    .ok()?;
    let dados = plist::Value::from_reader(Cursor::new(xml)).ok()?;
    let dados = dados.as_array()?.first()?.as_dictionary()?;
    let numero = |chave| dados.get(chave)?.as_signed_integer();
    let atual = numero("AppleRawMaxCapacity")
        .filter(|n| *n > 0)
        .or_else(|| numero("MaxCapacity"))?;
    let projeto = numero("DesignCapacity").filter(|n| *n > 0)?;
    Some(SaudeBateria {
        saude: atual as f64 * 100.0 / projeto as f64,
        ciclos: numero("CycleCount").unwrap_or(-1),
        capacidade_atual: atual,
        capacidade_projeto: projeto,
    })
}

pub async fn sensores_extras(_: &mut Vec<(String, f64)>) {}
