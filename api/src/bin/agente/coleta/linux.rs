use std::{collections::HashMap, fs, path::Path};

use argos::protocolo::{Bateria, DiscoFisico, Inventario, ModuloMemoria, Monitor, SaudeBateria};
use serde_json::Value;

use super::{juntar, limpar, texto};

fn ler(pasta: &Path, nome: &str) -> String {
    fs::read_to_string(pasta.join(nome))
        .unwrap_or_default()
        .trim()
        .to_owned()
}

pub async fn hardware() -> Inventario {
    let dmi = Path::new("/sys/class/dmi/id");
    let campo = |nome| limpar(&ler(dmi, nome));
    let (memoria, pci, blocos) = tokio::join!(
        texto("dmidecode", &["-t", "17"]),
        texto("lspci", &[]),
        texto(
            "lsblk",
            &[
                "-J",
                "-d",
                "-b",
                "-o",
                "NAME,MODEL,SERIAL,SIZE,ROTA,TRAN,TYPE"
            ]
        ),
    );
    Inventario {
        fabricante: campo("sys_vendor"),
        modelo: campo("product_name"),
        numero_serie: campo("product_serial"),
        placa_mae: juntar(campo("board_vendor"), campo("board_name")),
        bios: juntar(campo("bios_vendor"), campo("bios_version")),
        memorias: modulos(&memoria),
        gpus: pci
            .lines()
            .filter_map(|linha| {
                [
                    "VGA compatible controller: ",
                    "3D controller: ",
                    "Display controller: ",
                ]
                .iter()
                .find_map(|classe| linha.split_once(classe).map(|(_, gpu)| limpar(gpu)))
            })
            .collect(),
        discos_fisicos: discos(&blocos),
        monitores: monitores(),
        bateria: energia(PASTA).1,
        ..Inventario::default()
    }
}

fn modulos(saida: &str) -> Vec<ModuloMemoria> {
    let mut memoria = Vec::new();
    for bloco in saida.split("Memory Device").skip(1) {
        let campos: HashMap<_, _> = bloco
            .lines()
            .filter_map(|linha| linha.trim().split_once(": "))
            .collect();
        let ler = |nome: &str| campos.get(nome).copied().unwrap_or_default();
        let mut tamanho = ler("Size").split_whitespace();
        let bytes = match (
            tamanho.next().and_then(|valor| valor.parse::<i64>().ok()),
            tamanho.next(),
        ) {
            (Some(n), Some("kB" | "KB")) => n * 1024,
            (Some(n), Some("MB")) => n * 1024 * 1024,
            (Some(n), Some("GB")) => n * 1024 * 1024 * 1024,
            (Some(n), Some("TB")) => n * 1024 * 1024 * 1024 * 1024,
            _ => continue,
        };
        let velocidade = |campo| {
            ler(campo)
                .split_whitespace()
                .next()
                .and_then(|valor| valor.parse::<i64>().ok())
        };
        memoria.push(ModuloMemoria {
            slot: limpar(ler("Locator")),
            tamanho: bytes,
            tipo: super::limitar(&limpar(ler("Type")), 64),
            velocidade_mts: velocidade("Configured Memory Speed")
                .or_else(|| velocidade("Speed"))
                .unwrap_or_default(),
            fabricante: limpar(ler("Manufacturer")),
            modelo: limpar(ler("Part Number")),
            numero_serie: limpar(ler("Serial Number")),
        });
    }
    memoria
}

fn discos(saida: &str) -> Vec<DiscoFisico> {
    let blocos: Value = serde_json::from_str(saida).unwrap_or_default();
    blocos["blockdevices"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|bloco| {
            if bloco["type"] != "disk" {
                return None;
            }
            let ler = |campo: &str| bloco[campo].as_str().unwrap_or_default();
            let modelo = if ler("model").trim().is_empty() {
                ler("name")
            } else {
                ler("model")
            };
            let interface = ler("tran").to_ascii_uppercase();
            let tipo = if interface == "NVME" || ler("name").starts_with("nvme") {
                "NVMe"
            } else {
                match bloco["rota"]
                    .as_bool()
                    .or_else(|| bloco["rota"].as_u64().map(|v| v > 0))
                {
                    Some(true) => "HDD",
                    Some(false) => "SSD",
                    None => "",
                }
            };
            Some(DiscoFisico {
                modelo: limpar(modelo),
                numero_serie: limpar(ler("serial")),
                tamanho: bloco["size"]
                    .as_i64()
                    .or_else(|| ler("size").parse().ok())
                    .unwrap_or_default(),
                tipo: tipo.to_owned(),
                interface: if interface == "NVME" {
                    "NVMe".into()
                } else {
                    super::limitar(&interface, 32)
                },
            })
        })
        .collect()
}

fn monitores() -> Vec<Monitor> {
    fs::read_dir("/sys/class/drm")
        .into_iter()
        .flatten()
        .filter_map(Result::ok)
        .filter_map(|saida| {
            let saida = saida.path();
            if ler(&saida, "status") != "connected" {
                return None;
            }
            edid(&fs::read(saida.join("edid")).ok()?)
        })
        .collect()
}

fn edid(dados: &[u8]) -> Option<Monitor> {
    if dados.len() < 128 || !dados.starts_with(&[0, 255, 255, 255, 255, 255, 255, 0]) {
        return None;
    }
    let pnp = u16::from_be_bytes([dados[8], dados[9]]);
    let mut monitor = Monitor {
        fabricante: super::codigo_pnp(pnp),
        ..Monitor::default()
    };
    for bloco in dados[54..126].as_chunks::<18>().0 {
        if bloco[0] != 0 || bloco[1] != 0 {
            if monitor.resolucao.is_empty() {
                let largura = u16::from(bloco[2]) | (u16::from(bloco[4] & 0xf0) << 4);
                let altura = u16::from(bloco[5]) | (u16::from(bloco[7] & 0xf0) << 4);
                monitor.resolucao = format!("{largura}x{altura}");
            }
        } else {
            let texto = String::from_utf8_lossy(&bloco[5..]);
            let texto = limpar(texto.split(['\n', '\0']).next().unwrap_or_default());
            match bloco[3] {
                0xfc => monitor.modelo = texto,
                0xff => monitor.numero_serie = texto,
                _ => (),
            }
        }
    }
    Some(monitor)
}

const PASTA: &str = "/sys/class/power_supply";

pub async fn bateria() -> Option<Bateria> {
    energia(PASTA).0
}

fn energia(pasta: &str) -> (Option<Bateria>, Option<SaudeBateria>) {
    let mut bateria = None;
    let mut tomada = false;
    for entrada in fs::read_dir(pasta)
        .into_iter()
        .flatten()
        .filter_map(Result::ok)
    {
        let pasta = entrada.path();
        match ler(&pasta, "type").as_str() {
            "Battery" if bateria.is_none() && ler(&pasta, "present") != "0" => {
                bateria = Some(pasta)
            }
            "Mains" | "USB" | "USB_C" => tomada |= ler(&pasta, "online") == "1",
            _ => (),
        }
    }
    let Some(pasta) = bateria else {
        return (None, None);
    };
    let status = ler(&pasta, "status");
    let ler_numero = |chave| ler(&pasta, chave).parse::<i64>().ok();
    let carregando = status == "Charging";
    let estado = ler_numero("capacity").map(|valor| Bateria {
        carga: valor.clamp(0, 100) as f64,
        carregando,
        na_tomada: tomada || carregando || status == "Full",
    });
    let capacidade = ler_numero("energy_full")
        .zip(ler_numero("energy_full_design"))
        .or_else(|| ler_numero("charge_full").zip(ler_numero("charge_full_design")));
    let saude = capacidade
        .filter(|&(atual, projeto)| atual > 0 && projeto > 0)
        .map(|(atual, projeto)| SaudeBateria {
            saude: atual as f64 * 100.0 / projeto as f64,
            ciclos: ler_numero("cycle_count").unwrap_or(-1),
            capacidade_atual: atual / 1000,
            capacidade_projeto: projeto / 1000,
        });
    (estado, saude)
}

pub async fn sensores_extras(_: &mut Vec<(String, f64)>) {}
