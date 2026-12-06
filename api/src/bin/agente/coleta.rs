#[cfg(target_os = "linux")]
#[path = "coleta/linux.rs"]
mod plataforma;
#[cfg(target_os = "macos")]
#[path = "coleta/macos.rs"]
mod plataforma;
#[cfg(windows)]
#[path = "coleta/windows.rs"]
mod plataforma;

use std::{
    collections::HashSet,
    env,
    time::{Duration, Instant},
};

use argos::protocolo::{
    Amostra, Disco, InterfaceRede, Inventario, Processador, Sistema, Temperatura, TipoSensor,
};
use sysinfo::{Components, Disks, Networks, System};
use tokio::net::{UdpSocket, lookup_host};

pub struct Coletor {
    sistema: System,
    rede: Networks,
    discos: Disks,
    sensores: Components,
    anterior: Option<(Instant, u64, u64)>,
}

impl Coletor {
    pub fn novo() -> anyhow::Result<Self> {
        Ok(Self {
            sistema: System::new()?,
            rede: Networks::new()?,
            discos: Disks::new()?,
            sensores: Components::new()?,
            anterior: None,
        })
    }

    pub async fn coletar(&mut self, servidor: &str) -> Amostra {
        self.sistema.refresh_cpu_usage();
        tokio::time::sleep(Duration::from_secs(1)).await;
        self.sistema.refresh_cpu_usage();
        self.sistema.refresh_memory();
        self.discos.refresh(true);
        self.sensores.refresh(true);
        self.rede.refresh(true);

        let discos = discos(&self.discos);
        let mut temperaturas = temperaturas(&self.sensores).await;
        temperaturas.truncate(32);
        let temperatura_cpu = temperaturas
            .iter()
            .find(|sensor| sensor.tipo == TipoSensor::Cpu)
            .map_or(0.0, |sensor| sensor.valor);
        let (rx, tx) = self.rede.values().fold((0u64, 0u64), |(rx, tx), rede| {
            (
                rx.saturating_add(rede.total_received()),
                tx.saturating_add(rede.total_transmitted()),
            )
        });
        let agora = Instant::now();
        let (recebidos, enviados) = self.anterior.replace((agora, rx, tx)).map_or(
            (0, 0),
            |(anterior, rx_anterior, tx_anterior)| {
                let segundos = agora.duration_since(anterior).as_secs_f64();
                if segundos <= 0.0 || rx < rx_anterior || tx < tx_anterior {
                    return (0, 0);
                }
                (
                    ((rx - rx_anterior) as f64 / segundos) as i64,
                    ((tx - tx_anterior) as f64 / segundos) as i64,
                )
            },
        );
        Amostra {
            sistema: sistema(servidor).await,
            cpu_uso: self.sistema.global_cpu_usage().into(),
            load1: System::load_average().map_or(0.0, |carga| carga.one),
            memoria_usada: self.sistema.used_memory() as i64,
            memoria_total: self.sistema.total_memory() as i64,
            swap_usada: self.sistema.used_swap() as i64,
            swap_total: self.sistema.total_swap() as i64,
            rede_recebidos_bps: recebidos,
            rede_enviados_bps: enviados,
            uptime: System::uptime().unwrap_or_default() as i64,
            discos,
            temperatura_cpu,
            temperaturas,
            bateria: plataforma::bateria().await,
        }
    }
}

pub fn sistema_os() -> &'static str {
    if cfg!(target_os = "macos") {
        "darwin"
    } else {
        env::consts::OS
    }
}

pub fn arquitetura() -> &'static str {
    match env::consts::ARCH {
        "x86_64" => "amd64",
        "aarch64" => "arm64",
        arch => arch,
    }
}

pub async fn sistema(servidor: &str) -> Sistema {
    let hostname = System::host_name()
        .ok()
        .filter(|nome| !nome.is_empty())
        .unwrap_or_else(|| "argos".to_owned());
    Sistema {
        hostname: limitar(&hostname, 255),
        ip: ip_local(servidor).await.unwrap_or_default(),
        sistema: sistema_os().into(),
        plataforma: limitar(&System::name().unwrap_or_default(), 255),
        versao_sistema: limitar(&System::os_version().unwrap_or_default(), 255),
        kernel: limitar(&System::kernel_version().unwrap_or_default(), 255),
        arquitetura: arquitetura().into(),
        versao_agente: super::VERSAO.into(),
    }
}

async fn ip_local(servidor: &str) -> Option<String> {
    let url = url::Url::parse(servidor).ok()?;
    let endereco = (url.host_str()?, url.port_or_known_default()?);
    let enderecos = tokio::time::timeout(Duration::from_secs(3), lookup_host(endereco))
        .await
        .ok()?
        .ok()?;
    for remoto in enderecos {
        let origem = if remoto.is_ipv4() {
            "0.0.0.0:0"
        } else {
            "[::]:0"
        };
        if let Ok(socket) = UdpSocket::bind(origem).await
            && socket.connect(remoto).await.is_ok()
        {
            return Some(socket.local_addr().ok()?.ip().to_string());
        }
    }
    None
}

fn discos(dispositivos: &Disks) -> Vec<Disco> {
    let mut vistos = HashSet::new();
    dispositivos
        .iter()
        .filter_map(|disco| {
            let ponto = disco.mount_point().to_string_lossy();
            let fs = disco.file_system().to_str().unwrap_or_default();
            if matches!(
                fs,
                "squashfs" | "tmpfs" | "devtmpfs" | "overlay" | "devfs" | "autofs" | "nullfs"
            ) || disco.total_space() == 0
                || (ponto != "/System/Volumes/Data"
                    && [
                        "/System/",
                        "/private/var/",
                        "/Library/Developer/CoreSimulator/",
                    ]
                    .iter()
                    .any(|prefixo| ponto.starts_with(prefixo)))
                || !vistos.insert(disco.name())
            {
                return None;
            }
            Some(Disco {
                ponto: ponto.into_owned(),
                usado: disco.total_space().saturating_sub(disco.available_space()) as i64,
                total: disco.total_space() as i64,
            })
        })
        .take(64)
        .collect()
}

async fn temperaturas(componentes: &Components) -> Vec<Temperatura> {
    let mut sensores: Vec<_> = componentes
        .iter()
        .filter_map(|comp| {
            comp.temperature()
                .map(|valor| (comp.label().to_ascii_lowercase(), f64::from(valor)))
        })
        .collect();
    plataforma::sensores_extras(&mut sensores).await;
    sensores.retain(|(_, temp)| leitura_valida(*temp));
    let mut lista = Vec::new();
    let candidatos: &[&[&str]] = &[
        &["coretemp package", "package id", "x86_pkg_temp"],
        &["k10temp", "zenpower", "tctl"],
        &["coretemp", "cpu core", "cpu package"],
        &["tdie", "tc0", "cpu proximity"],
        &["cpu_thermal", "cpu-thermal", "soc_thermal", "cpu"],
        &["thermalzone", "thermal_zone", "acpitz"],
    ];
    let cpu = candidatos.iter().find_map(|familia| {
        sensores
            .iter()
            .filter_map(|(nome, valor)| {
                familia
                    .iter()
                    .any(|prefixo| nome.contains(prefixo))
                    .then_some(*valor)
            })
            .reduce(f64::max)
    });
    if let Some(valor) = cpu {
        lista.push(Temperatura {
            nome: "CPU".into(),
            tipo: TipoSensor::Cpu,
            valor,
        });
    }
    for (trecho, nome, tipo, separado) in [
        ("amdgpu", "GPU AMD", TipoSensor::Gpu, false),
        ("radeon", "GPU AMD", TipoSensor::Gpu, false),
        ("nouveau", "GPU NVIDIA", TipoSensor::Gpu, false),
        ("tg0", "GPU", TipoSensor::Gpu, false),
        ("nvme", "NVMe", TipoSensor::Disco, true),
        ("drivetemp", "Disco", TipoSensor::Disco, true),
        ("nand", "SSD", TipoSensor::Disco, false),
        ("th0p", "Disco", TipoSensor::Disco, false),
        ("battery", "Bateria", TipoSensor::Bateria, false),
        ("pch", "Chipset", TipoSensor::Outro, false),
        ("iwlwifi", "Wi-Fi", TipoSensor::Outro, false),
    ] {
        let valores = sensores
            .iter()
            .filter_map(|(label, temp)| label.contains(trecho).then_some(*temp));
        let valores: Vec<_> = if separado {
            valores.collect()
        } else {
            valores.reduce(f64::max).into_iter().collect()
        };
        adicionar_temperaturas(&mut lista, nome, tipo, &valores);
    }
    let nvidia = texto(
        "nvidia-smi",
        &[
            "--query-gpu=temperature.gpu",
            "--format=csv,noheader,nounits",
        ],
    )
    .await;
    let valores: Vec<_> = nvidia
        .lines()
        .filter_map(|linha| linha.trim().parse().ok())
        .filter(|valor| leitura_valida(*valor))
        .collect();
    adicionar_temperaturas(&mut lista, "GPU NVIDIA", TipoSensor::Gpu, &valores);
    lista
}

fn adicionar_temperaturas(
    lista: &mut Vec<Temperatura>,
    nome: &str,
    tipo: TipoSensor,
    valores: &[f64],
) {
    for (i, &valor) in valores.iter().enumerate() {
        let nome = if valores.len() > 1 {
            format!("{nome} {}", i + 1)
        } else {
            nome.to_owned()
        };
        lista.push(Temperatura { nome, tipo, valor });
    }
}

fn leitura_valida(valor: f64) -> bool {
    valor > 5.0 && valor < 125.0
}

pub async fn inventario() -> Inventario {
    let mut dados = plataforma::hardware().await;
    if let Ok(mut sistema) = System::new() {
        sistema.refresh_cpu_all();
        sistema.refresh_memory();
        let cpus = sistema.cpus();
        dados.memoria_total = sistema.total_memory() as i64;
        dados.processador = Processador {
            modelo: cpus
                .first()
                .map_or(String::new(), |cpu| limitar(cpu.brand(), 255)),
            nucleos: System::physical_core_count().unwrap_or_default() as i64,
            threads: cpus.len() as i64,
            frequencia_mhz: cpus.first().map_or(0.0, |cpu| cpu.frequency() as f64),
        };
    }
    if let Ok(redes) = Networks::new_with_refreshed_list() {
        dados.interfaces = redes
            .iter()
            .filter_map(|(nome, rede)| {
                let ips: Vec<_> = rede
                    .ip_networks()
                    .iter()
                    .filter(|ip| !ip.addr.is_loopback())
                    .take(32)
                    .map(ToString::to_string)
                    .collect();
                if ips.is_empty() && rede.mac_address().to_string() == "00:00:00:00:00:00" {
                    return None;
                }
                Some(InterfaceRede {
                    nome: limitar(&nome.to_string_lossy(), 255),
                    mac: rede.mac_address().to_string(),
                    ips,
                })
            })
            .take(64)
            .collect();
        dados.interfaces.sort_by(|a, b| a.nome.cmp(&b.nome));
    }
    dados.memorias.truncate(64);
    dados.gpus.truncate(16);
    dados.discos_fisicos.truncate(64);
    dados.monitores.truncate(16);
    dados
}

fn limitar(texto: &str, maximo: usize) -> String {
    texto.chars().take(maximo).collect()
}

fn limpar(texto: &str) -> String {
    let texto = texto.trim();
    if matches!(
        texto.to_ascii_lowercase().as_str(),
        "unknown"
            | "none"
            | "n/a"
            | "not specified"
            | "default string"
            | "system serial number"
            | "to be filled by o.e.m."
    ) {
        return String::new();
    }
    limitar(texto, 255)
}

fn juntar(a: String, b: String) -> String {
    limitar(
        &[a, b]
            .into_iter()
            .filter(|v| !v.is_empty())
            .collect::<Vec<_>>()
            .join(" "),
        255,
    )
}

#[cfg(unix)]
fn codigo_pnp(pnp: u16) -> String {
    let codigo: String = [10, 5, 0]
        .into_iter()
        .map(|deslocamento| char::from(64 + ((pnp >> deslocamento) & 31) as u8))
        .collect();
    fabrica_pnp(&codigo)
}

fn fabrica_pnp(codigo: &str) -> String {
    match codigo {
        "ACR" => "Acer",
        "APP" => "Apple",
        "AUS" => "ASUS",
        "BNQ" => "BenQ",
        "DEL" => "Dell",
        "GSM" => "LG",
        "HPN" | "HWP" => "HP",
        "LEN" => "Lenovo",
        "PHL" => "Philips",
        "SAM" | "SEC" => "Samsung",
        "VSC" => "ViewSonic",
        "AUO" => "AU Optronics",
        "CMN" => "Innolux",
        "LGD" => "LG Display",
        "SDC" => "Samsung Display",
        "SHP" => "Sharp",
        _ => codigo,
    }
    .to_owned()
}

async fn texto(executavel: &str, args: &[&str]) -> String {
    let dados = super::capturar(executavel, args, Duration::from_secs(5))
        .await
        .unwrap_or_default();
    String::from_utf8_lossy(&dados).into_owned()
}
