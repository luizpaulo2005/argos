use serde::{Deserialize, Deserializer, Serialize};
use uuid::Uuid;

fn lista<'de, D: Deserializer<'de>, T: Deserialize<'de>>(d: D) -> Result<Vec<T>, D::Error> {
    Ok(Option::<Vec<T>>::deserialize(d)?.unwrap_or_default())
}

#[derive(Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Sistema {
    pub hostname: String,
    pub ip: String,
    pub sistema: String,
    pub plataforma: String,
    pub versao_sistema: String,
    pub kernel: String,
    pub arquitetura: String,
    pub versao_agente: String,
}

impl Sistema {
    pub fn valido(&self) -> bool {
        !self.hostname.is_empty()
            && [
                &self.hostname,
                &self.plataforma,
                &self.versao_sistema,
                &self.kernel,
            ]
            .iter()
            .all(|valor| valor.chars().count() <= 255)
            && [
                &self.ip,
                &self.sistema,
                &self.arquitetura,
                &self.versao_agente,
            ]
            .iter()
            .all(|valor| valor.chars().count() <= 64)
    }
}

#[derive(Deserialize, Serialize)]
pub struct Disco {
    pub ponto: String,
    pub usado: i64,
    pub total: i64,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Amostra {
    pub sistema: Sistema,
    pub cpu_uso: f64,
    pub load1: f64,
    pub memoria_usada: i64,
    pub memoria_total: i64,
    pub swap_usada: i64,
    pub swap_total: i64,
    pub rede_recebidos_bps: i64,
    pub rede_enviados_bps: i64,
    pub uptime: i64,
    #[serde(deserialize_with = "lista")]
    pub discos: Vec<Disco>,
    #[serde(default)]
    pub temperatura_cpu: f64,
    #[serde(default, deserialize_with = "lista")]
    pub temperaturas: Vec<Temperatura>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bateria: Option<Bateria>,
}

impl Amostra {
    pub fn valida(&self) -> bool {
        self.sistema.valido()
            && self.discos.len() <= 64
            && self.temperaturas.len() <= 32
            && self
                .temperaturas
                .iter()
                .all(|sensor| sensor.nome.chars().count() <= 64)
    }
}

#[derive(Clone, Copy, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum TipoSensor {
    Cpu,
    Gpu,
    Disco,
    Bateria,
    Outro,
}

#[derive(Deserialize, Serialize)]
pub struct Temperatura {
    pub nome: String,
    pub tipo: TipoSensor,
    pub valor: f64,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Bateria {
    pub carga: f64,
    pub carregando: bool,
    pub na_tomada: bool,
}

#[derive(Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SaudeBateria {
    pub saude: f64,
    pub ciclos: i64,
    pub capacidade_atual: i64,
    pub capacidade_projeto: i64,
}

#[derive(Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Processador {
    pub modelo: String,
    pub nucleos: i64,
    pub threads: i64,
    pub frequencia_mhz: f64,
}

#[derive(Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModuloMemoria {
    pub slot: String,
    pub tamanho: i64,
    pub tipo: String,
    pub velocidade_mts: i64,
    pub fabricante: String,
    #[serde(default)]
    pub modelo: String,
    #[serde(default)]
    pub numero_serie: String,
}

#[derive(Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscoFisico {
    pub modelo: String,
    pub numero_serie: String,
    pub tamanho: i64,
    pub tipo: String,
    pub interface: String,
}

#[derive(Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Monitor {
    pub fabricante: String,
    pub modelo: String,
    pub numero_serie: String,
    pub resolucao: String,
}

#[derive(Deserialize, Serialize)]
pub struct InterfaceRede {
    pub nome: String,
    pub mac: String,
    #[serde(deserialize_with = "lista")]
    pub ips: Vec<String>,
}

#[derive(Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Inventario {
    pub fabricante: String,
    pub modelo: String,
    pub numero_serie: String,
    pub placa_mae: String,
    pub bios: String,
    pub processador: Processador,
    pub memoria_total: i64,
    #[serde(deserialize_with = "lista")]
    pub memorias: Vec<ModuloMemoria>,
    #[serde(deserialize_with = "lista")]
    pub gpus: Vec<String>,
    #[serde(deserialize_with = "lista")]
    pub interfaces: Vec<InterfaceRede>,
    #[serde(default, deserialize_with = "lista")]
    pub discos_fisicos: Vec<DiscoFisico>,
    #[serde(default, deserialize_with = "lista")]
    pub monitores: Vec<Monitor>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bateria: Option<SaudeBateria>,
}

impl Inventario {
    pub fn valido(&self) -> bool {
        fn limites(campos: &[&String], maximo: usize) -> bool {
            campos.iter().all(|campo| campo.chars().count() <= maximo)
        }
        limites(
            &[
                &self.fabricante,
                &self.modelo,
                &self.numero_serie,
                &self.placa_mae,
                &self.bios,
                &self.processador.modelo,
            ],
            255,
        ) && self.gpus.len() <= 16
            && self.memorias.len() <= 64
            && self.memorias.iter().all(|m| {
                limites(&[&m.slot, &m.fabricante, &m.modelo, &m.numero_serie], 255)
                    && limites(&[&m.tipo], 64)
            })
            && self.interfaces.len() <= 64
            && self
                .interfaces
                .iter()
                .all(|i| limites(&[&i.nome], 255) && limites(&[&i.mac], 64) && i.ips.len() <= 32)
            && self.discos_fisicos.len() <= 64
            && self.discos_fisicos.iter().all(|d| {
                limites(&[&d.modelo, &d.numero_serie], 255) && limites(&[&d.tipo, &d.interface], 32)
            })
            && self.monitores.len() <= 16
            && self.monitores.iter().all(|m| {
                limites(&[&m.fabricante, &m.modelo, &m.numero_serie], 255)
                    && limites(&[&m.resolucao], 32)
            })
    }
}

#[derive(Clone, Copy, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum TipoComando {
    Desligar,
    Reiniciar,
    Atualizar,
    ReiniciarAgente,
}

impl TipoComando {
    pub fn nome(self) -> &'static str {
        match self {
            Self::Desligar => "desligar",
            Self::Reiniciar => "reiniciar",
            Self::Atualizar => "atualizar",
            Self::ReiniciarAgente => "reiniciar-agente",
        }
    }

    pub fn versao_minima(self) -> [u32; 3] {
        match self {
            Self::ReiniciarAgente => [0, 6, 0],
            _ => [0, 5, 0],
        }
    }

    pub fn afeta_computador(self) -> bool {
        matches!(self, Self::Desligar | Self::Reiniciar)
    }
}

#[derive(Deserialize, Serialize)]
pub struct Comando {
    pub id: Uuid,
    pub tipo: TipoComando,
}

#[derive(Default, Deserialize, Serialize)]
pub struct RespostaMetricas {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub comando: Option<Comando>,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Cadastro {
    pub token_cadastro: String,
    pub sistema: Sistema,
}

#[derive(Deserialize, Serialize)]
pub struct RespostaCadastro {
    pub token: String,
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn aceita_bateria_de_agente_go_sem_contagem_de_ciclos() {
        let dados = r#"{"saude":100,"ciclos":-1,"capacidadeAtual":5000,"capacidadeProjeto":5000}"#;
        let bateria: SaudeBateria = serde_json::from_str(dados).unwrap();
        assert_eq!(bateria.ciclos, -1);
        assert_eq!(serde_json::to_value(bateria).unwrap()["ciclos"], -1);
    }
}
