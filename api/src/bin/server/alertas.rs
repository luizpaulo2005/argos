use std::{
    collections::{BTreeMap, HashMap, HashSet},
    time::Duration,
};

use argos::protocolo::Disco;
use reqwest::Client;
use serde_json::json;
use sqlx::{PgConnection, types::Json};
use uuid::Uuid;

use crate::{App, db::consultas::*};

const INTERVALO: Duration = Duration::from_secs(30);

pub async fn iniciar(app: App) {
    let cliente = Client::builder().timeout(Duration::from_secs(10)).build();
    let mut relogio =
        tokio::time::interval_at(tokio::time::Instant::now() + 2 * INTERVALO, INTERVALO);
    relogio.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
    loop {
        relogio.tick().await;
        match avaliar(&app).await {
            Ok(mensagens) => {
                if let (Ok(cliente), Some((token, chat))) = (&cliente, &app.config.telegram)
                    && !mensagens.is_empty()
                {
                    let resultado = cliente
                        .post(format!("https://api.telegram.org/bot{token}/sendMessage"))
                        .json(&json!({ "chat_id": chat, "text": resumir(&mensagens) }))
                        .send()
                        .await
                        .and_then(|resposta| resposta.error_for_status());
                    if let Err(erro) = resultado {
                        tracing::warn!(erro = %erro.without_url(), "Falha ao notificar pelo Telegram");
                    }
                }
            }
            Err(erro) => tracing::warn!(%erro, "Falha ao avaliar alertas"),
        }
    }
}

#[derive(Clone, Copy, Default)]
struct Regra {
    limite: f64,
    minutos: i32,
    ativo: bool,
}

#[derive(Eq, PartialEq, Hash)]
struct Chave {
    id: Uuid,
    tipo: String,
    alvo: String,
}

type Minimo = (i32, f64, f64, f64);

async fn minimos(
    db: &mut PgConnection,
    minutos: i32,
) -> Result<HashMap<Uuid, Minimo>, sqlx::Error> {
    let linhas: Vec<(Uuid, i32, f64, f64, f64)> = sqlx::query_as(OBTER_MINIMOS_RECENTES)
        .bind(minutos)
        .fetch_all(db)
        .await?;
    Ok(linhas
        .into_iter()
        .map(|(id, amostras, cpu, memoria, temperatura)| {
            (id, (amostras, cpu, memoria, temperatura))
        })
        .collect())
}

async fn avaliar(app: &App) -> Result<Vec<String>, sqlx::Error> {
    let mut tx = app.banco.begin().await?;
    let trava: bool =
        sqlx::query_scalar("SELECT pg_try_advisory_xact_lock(hashtext('argos:alertas'))")
            .fetch_one(&mut *tx)
            .await?;
    if !trava {
        return Ok(Vec::new());
    }

    let linhas: Vec<(String, f64, i32, bool)> =
        sqlx::query_as(r#"SELECT tipo, limite, minutos, ativo FROM "regraAlerta""#)
            .fetch_all(&mut *tx)
            .await?;
    let regras: HashMap<_, _> = linhas
        .into_iter()
        .map(|(tipo, limite, minutos, ativo)| {
            (
                tipo,
                Regra {
                    limite,
                    minutos,
                    ativo,
                },
            )
        })
        .collect();
    let regra = |tipo: &str| regras.get(tipo).copied().unwrap_or_default();
    type Dispositivo = (Uuid, String, Json<Option<Vec<Disco>>>, bool, bool);
    let dispositivos: Vec<Dispositivo> = sqlx::query_as(OBTER_ESTADO_DISPOSITIVOS)
        .bind(regra("offline").minutos)
        .fetch_all(&mut *tx)
        .await?;
    let cpu = minimos(&mut tx, regra("cpu").minutos).await?;
    let memoria = minimos(&mut tx, regra("memoria").minutos).await?;
    let temperatura = minimos(&mut tx, regra("temperatura").minutos).await?;
    let mut offline = HashSet::new();
    let mut violacoes = HashMap::new();

    for (id, nome, Json(discos), pessoal, online) in dispositivos {
        let mut registrar = |tipo: &str, alvo: String, valor: f64| {
            violacoes.insert(
                Chave {
                    id,
                    tipo: tipo.to_owned(),
                    alvo,
                },
                (nome.clone(), valor),
            );
        };
        if !online {
            offline.insert(id);
            if regra("offline").ativo && !pessoal {
                registrar("offline", String::new(), 0.0);
            }
            continue;
        }
        for (tipo, amostra) in [
            ("cpu", cpu.get(&id).map(|a| (a.0, a.1))),
            ("memoria", memoria.get(&id).map(|a| (a.0, a.2))),
            (
                "temperatura",
                temperatura
                    .get(&id)
                    .filter(|a| a.3 > 0.0)
                    .map(|a| (a.0, a.3)),
            ),
        ] {
            let regra = regra(tipo);
            if let Some((amostras, valor)) = amostra
                && regra.ativo
                && amostras >= (regra.minutos * 2 - 1).max(1)
                && valor >= regra.limite
            {
                registrar(tipo, String::new(), valor);
            }
        }
        if regra("disco").ativo {
            for disco in discos
                .unwrap_or_default()
                .into_iter()
                .filter(|d| d.total > 0)
            {
                let valor = disco.usado as f64 * 100.0 / disco.total as f64;
                if valor >= regra("disco").limite {
                    registrar("disco", disco.ponto, valor);
                }
            }
        }
    }

    let mut mensagens = Vec::new();
    type AlertaAberto = (Uuid, Uuid, String, bool, String, String);
    let abertos: Vec<AlertaAberto> = sqlx::query_as(OBTER_ALERTAS_ABERTOS)
        .fetch_all(&mut *tx)
        .await?;
    for (alerta, id, nome, pessoal, tipo, alvo) in abertos {
        let chave = Chave { id, tipo, alvo };
        if violacoes.remove(&chave).is_some() || (chave.tipo != "offline" && offline.contains(&id))
        {
            continue;
        }
        sqlx::query(RESOLVER_ALERTA)
            .bind(alerta)
            .execute(&mut *tx)
            .await?;
        if regra(&chave.tipo).ativo && !(pessoal && chave.tipo == "offline") {
            mensagens.push(mensagem(&chave, &nome, None));
        }
    }
    for (chave, (nome, valor)) in violacoes {
        let resultado = sqlx::query(ABRIR_ALERTA)
            .bind(chave.id)
            .bind(&chave.tipo)
            .bind(&chave.alvo)
            .bind(valor)
            .execute(&mut *tx)
            .await?;
        if resultado.rows_affected() > 0 {
            mensagens.push(mensagem(&chave, &nome, Some(valor)));
        }
    }
    mensagens.extend(eventos(&mut tx).await?);
    tx.commit().await?;
    Ok(mensagens)
}

fn mensagem(alarme: &Chave, nome: &str, valor: Option<f64>) -> String {
    let recurso = match alarme.tipo.as_str() {
        "offline" if valor.is_some() => return format!("🔴 {nome} está offline"),
        "offline" => return format!("✅ {nome} voltou a ficar online"),
        "cpu" => "CPU",
        "memoria" => "Memória",
        "temperatura" => "Temperatura da CPU",
        _ => "Disco",
    };
    let alvo = if alarme.alvo.is_empty() {
        recurso.to_owned()
    } else {
        format!("{recurso} {}", alarme.alvo)
    };
    let unidade = if alarme.tipo == "temperatura" {
        " °C"
    } else {
        "%"
    };
    match valor {
        Some(valor) => format!("🔴 {nome}: {alvo} em {valor:.0}{unidade}"),
        None => format!("✅ {nome}: {alvo} voltou ao normal"),
    }
}

async fn eventos(db: &mut PgConnection) -> Result<Vec<String>, sqlx::Error> {
    type Evento = (Uuid, String, String, Option<String>, String);
    let pendentes: Vec<Evento> = sqlx::query_as(OBTER_EVENTOS_NAO_NOTIFICADOS)
        .fetch_all(&mut *db)
        .await?;
    if pendentes.is_empty() {
        return Ok(Vec::new());
    }
    let regras: Vec<(String, bool)> = sqlx::query_as(r#"SELECT tipo, ativo FROM "regraEvento""#)
        .fetch_all(&mut *db)
        .await?;
    let regras: HashMap<_, _> = regras.into_iter().collect();
    let ids: Vec<_> = pendentes.iter().map(|evento| evento.0).collect();
    let mut mensagens = Vec::new();
    let mut atualizados = BTreeMap::<String, Vec<String>>::new();
    for (_, tipo, nome, usuario, detalhe) in pendentes {
        if !regras.get(&tipo).copied().unwrap_or(false) {
            continue;
        }
        let quem = usuario
            .as_deref()
            .filter(|nome| !nome.is_empty())
            .unwrap_or("Alguém");
        let texto = match tipo.as_str() {
            "dispositivo-cadastrado" if detalhe.is_empty() => {
                format!("🆕 Novo dispositivo cadastrado: {nome}")
            }
            "dispositivo-cadastrado" => {
                format!("🆕 Novo dispositivo cadastrado: {nome} ({detalhe})")
            }
            "dispositivo-removido" => format!("🗑️ {quem} removeu {nome}"),
            "comando-enviado" => match detalhe.as_str() {
                "desligar" => format!("⏻ {quem} desligou {nome}"),
                "reiniciar" => format!("🔁 {quem} reiniciou {nome}"),
                "atualizar" => format!("⬆️ {quem} pediu a atualização de {nome}"),
                "reiniciar-agente" => format!("♻️ {quem} reiniciou o agente de {nome}"),
                _ => format!("{quem} enviou um comando para {nome}"),
            },
            "agente-atualizado" => {
                let versao = detalhe.split_once(" → ").map_or("", |(_, versao)| versao);
                atualizados.entry(versao.to_owned()).or_default().push(nome);
                continue;
            }
            _ => continue,
        };
        mensagens.push(texto);
    }
    for (versao, nomes) in atualizados {
        let texto = if nomes.len() == 1 {
            format!("⬆️ {}: agente atualizado para {versao}", nomes[0])
        } else {
            let listados = nomes[..nomes.len().min(10)].join(", ");
            let sufixo = if nomes.len() > 10 { "…" } else { "" };
            format!(
                "⬆️ {} agentes atualizados para {versao}: {listados}{sufixo}",
                nomes.len()
            )
        };
        mensagens.push(texto);
    }
    sqlx::query(MARCAR_EVENTOS_NOTIFICADOS)
        .bind(&ids)
        .execute(db)
        .await?;
    Ok(mensagens)
}

fn resumir(mensagens: &[String]) -> String {
    let mut texto = String::new();
    for (i, linha) in mensagens.iter().enumerate() {
        if texto.len() + linha.len() > 4000 {
            texto.push_str(&format!("… e mais {} no painel", mensagens.len() - i));
            break;
        }
        texto.push_str(linha);
        texto.push('\n');
    }
    texto.trim().to_owned()
}
