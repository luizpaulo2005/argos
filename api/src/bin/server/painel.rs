use argos::protocolo::TipoComando;
use axum::{
    Json,
    extract::{
        Path, Query, State,
        rejection::{PathRejection, QueryRejection},
    },
    http::StatusCode,
};
use serde::Deserialize;
use serde_json::{Value, json};
use sqlx::postgres::PgQueryResult;
use uuid::Uuid;

use crate::{
    App, Corpo, Erro,
    auth::{Admin, Usuario},
    db::{self, consultas::*},
};

type RespostaLista = Result<Json<Option<Vec<Value>>>, Erro>;

fn dispositivo_ausente() -> Erro {
    Erro(StatusCode::NOT_FOUND, "Dispositivo não encontrado.".into())
}

fn atualizada(
    resultado: PgQueryResult,
    ausente: impl FnOnce() -> Erro,
) -> Result<StatusCode, Erro> {
    if resultado.rows_affected() == 0 {
        return Err(ausente());
    }
    Ok(StatusCode::NO_CONTENT)
}

fn id(param: Result<Path<Uuid>, PathRejection>) -> Result<Uuid, Erro> {
    param.map(|Path(id)| id).map_err(|_| Erro::invalido())
}

pub async fn dispositivos(State(app): State<App>, _: Usuario) -> RespostaLista {
    Ok(Json(
        db::lista(&app.banco, sqlx::query_scalar(OBTER_DISPOSITIVOS)).await?,
    ))
}

pub async fn dispositivo(
    State(app): State<App>,
    _: Usuario,
    param: Result<Path<Uuid>, PathRejection>,
) -> Result<Json<Value>, Erro> {
    let registro = sqlx::query_scalar(OBTER_DISPOSITIVO)
        .bind(id(param)?)
        .fetch_optional(&app.banco)
        .await?
        .ok_or_else(dispositivo_ausente)?;
    Ok(Json(registro))
}

#[derive(Deserialize)]
pub struct Nome {
    nome: String,
}

pub async fn renomear(
    State(app): State<App>,
    _: Admin,
    param: Result<Path<Uuid>, PathRejection>,
    Corpo(dados): Corpo<Nome>,
) -> Result<StatusCode, Erro> {
    if !(1..=100).contains(&dados.nome.chars().count()) {
        return Err(Erro::invalido());
    }
    let nome = dados.nome.trim();
    if nome.is_empty() {
        return Err(Erro(StatusCode::BAD_REQUEST, "Informe um nome.".into()));
    }
    let resultado = sqlx::query(RENOMEAR_DISPOSITIVO)
        .bind(id(param)?)
        .bind(nome)
        .execute(&app.banco)
        .await?;
    atualizada(resultado, dispositivo_ausente)
}

pub async fn remover(
    State(app): State<App>,
    Admin(usuario): Admin,
    param: Result<Path<Uuid>, PathRejection>,
) -> Result<StatusCode, Erro> {
    let id = id(param)?;
    let mut tx = app.banco.begin().await?;
    let nome: String = sqlx::query_scalar(REMOVER_DISPOSITIVO)
        .bind(id)
        .fetch_optional(&mut *tx)
        .await?
        .ok_or_else(dispositivo_ausente)?;
    db::evento(
        &mut tx,
        "dispositivo-removido",
        None,
        &nome,
        Some(&usuario.nome),
        "",
    )
    .await?;
    tx.commit().await?;
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Deserialize)]
pub struct Pessoal {
    pessoal: bool,
}

pub async fn marcar_pessoal(
    State(app): State<App>,
    _: Admin,
    param: Result<Path<Uuid>, PathRejection>,
    Corpo(dados): Corpo<Pessoal>,
) -> Result<StatusCode, Erro> {
    let resultado = sqlx::query(MARCAR_DISPOSITIVO_PESSOAL)
        .bind(id(param)?)
        .bind(dados.pessoal)
        .execute(&app.banco)
        .await?;
    atualizada(resultado, dispositivo_ausente)
}

#[derive(Deserialize)]
pub struct Periodo {
    periodo: Option<String>,
}

pub async fn serie(
    State(app): State<App>,
    _: Usuario,
    param: Result<Path<Uuid>, PathRejection>,
    query: Result<Query<Periodo>, QueryRejection>,
) -> RespostaLista {
    let Query(query) = query.map_err(|_| Erro::invalido())?;
    let periodo: f64 = match query.periodo.as_deref().unwrap_or("1h") {
        "1h" => 3_600.0,
        "6h" => 21_600.0,
        "24h" => 86_400.0,
        "7d" => 604_800.0,
        "30d" => 2_592_000.0,
        _ => return Err(Erro::invalido()),
    };
    Ok(Json(
        db::lista(
            &app.banco,
            sqlx::query_scalar(OBTER_METRICAS)
                .bind(id(param)?)
                .bind((periodo / 120.0).max(30.0))
                .bind(periodo),
        )
        .await?,
    ))
}

#[derive(Deserialize)]
pub struct NovoComando {
    tipo: TipoComando,
}

fn versao_atende(versao: &str, comando: TipoComando) -> bool {
    let mut partes = versao.split('.');
    let atual = [(); 3].map(|_| {
        partes
            .next()
            .and_then(|numero| numero.parse().ok())
            .unwrap_or(0)
    });
    atual >= comando.versao_minima()
}

pub async fn enviar_comando(
    State(app): State<App>,
    Admin(usuario): Admin,
    param: Result<Path<Uuid>, PathRejection>,
    Corpo(dados): Corpo<NovoComando>,
) -> Result<StatusCode, Erro> {
    let id = id(param)?;
    let mut tx = app.banco.begin().await?;
    let (nome, versao, pessoal, online): (String, String, bool, bool) =
        sqlx::query_as(BLOQUEAR_DISPOSITIVO)
            .bind(id)
            .fetch_optional(&mut *tx)
            .await?
            .ok_or_else(dispositivo_ausente)?;
    if !online {
        return Err(Erro(
            StatusCode::BAD_REQUEST,
            "O dispositivo está offline.".into(),
        ));
    }
    if !versao_atende(&versao, dados.tipo) {
        return Err(Erro(
            StatusCode::BAD_REQUEST,
            format!(
                "Agente {versao} não executa este comando; aguarde a atualização automática (até 1h)."
            ),
        ));
    }
    if pessoal && dados.tipo.afeta_computador() {
        return Err(Erro(
            StatusCode::BAD_REQUEST,
            "Dispositivo pessoal: desligar e reiniciar ficam bloqueados.".into(),
        ));
    }
    sqlx::query(CRIAR_COMANDO)
        .bind(id)
        .bind(dados.tipo.nome())
        .bind(&usuario.id)
        .execute(&mut *tx)
        .await?;
    db::evento(
        &mut tx,
        "comando-enviado",
        Some(id),
        &nome,
        Some(&usuario.nome),
        dados.tipo.nome(),
    )
    .await?;
    tx.commit().await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn atualizar_agentes(
    State(app): State<App>,
    Admin(usuario): Admin,
) -> Result<Json<Value>, Erro> {
    let mut tx = app.banco.begin().await?;
    let dispositivos: Vec<(Uuid, String, bool)> = sqlx::query_as(
        r#"
        SELECT id, "versaoAgente", "ultimoContato" > now() - interval '90 seconds' FROM dispositivo
        ORDER BY id FOR KEY SHARE
    "#,
    )
    .fetch_all(&mut *tx)
    .await?;
    let mut enviados = 0;
    for (id, versao, online) in &dispositivos {
        if *online && versao_atende(versao, TipoComando::Atualizar) {
            sqlx::query(CRIAR_COMANDO)
                .bind(id)
                .bind("atualizar")
                .bind(&usuario.id)
                .execute(&mut *tx)
                .await?;
            enviados += 1;
        }
    }
    if enviados > 0 {
        db::evento(
            &mut tx,
            "comando-enviado",
            None,
            &format!("{enviados} agente(s)"),
            Some(&usuario.nome),
            "atualizar",
        )
        .await?;
    }
    tx.commit().await?;
    Ok(Json(
        json!({ "enviados": enviados, "ignorados": dispositivos.len() - enviados }),
    ))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FiltroAlerta {
    somente_ativos: Option<bool>,
}

pub async fn alertas(
    State(app): State<App>,
    _: Usuario,
    filtro: Result<Query<FiltroAlerta>, QueryRejection>,
) -> RespostaLista {
    let Query(filtro) = filtro.map_err(|_| Erro::invalido())?;
    Ok(Json(
        db::lista(
            &app.banco,
            sqlx::query_scalar(OBTER_ALERTAS).bind(filtro.somente_ativos.unwrap_or_default()),
        )
        .await?,
    ))
}

pub async fn regras_alerta(State(app): State<App>, _: Usuario) -> RespostaLista {
    Ok(Json(
        db::lista(&app.banco, sqlx::query_scalar(OBTER_REGRAS_ALERTA)).await?,
    ))
}

pub async fn eventos(State(app): State<App>, _: Usuario) -> RespostaLista {
    Ok(Json(
        db::lista(&app.banco, sqlx::query_scalar(OBTER_EVENTOS)).await?,
    ))
}

pub async fn regras_evento(State(app): State<App>, _: Usuario) -> RespostaLista {
    Ok(Json(
        db::lista(&app.banco, sqlx::query_scalar(OBTER_REGRAS_EVENTO)).await?,
    ))
}

#[derive(Deserialize)]
pub struct RegraAlerta {
    limite: f64,
    minutos: i32,
    ativo: bool,
}

pub async fn alterar_regra_alerta(
    State(app): State<App>,
    _: Admin,
    Path(tipo): Path<String>,
    Corpo(regra): Corpo<RegraAlerta>,
) -> Result<StatusCode, Erro> {
    if !matches!(
        tipo.as_str(),
        "offline" | "cpu" | "memoria" | "disco" | "temperatura"
    ) || !(0.0..=150.0).contains(&regra.limite)
        || !(0..=1440).contains(&regra.minutos)
    {
        return Err(Erro::invalido());
    }
    if tipo != "temperatura" && regra.limite > 100.0 {
        return Err(Erro(
            StatusCode::BAD_REQUEST,
            "O limite em percentual vai até 100.".into(),
        ));
    }
    if tipo == "offline" && regra.minutos < 1 {
        return Err(Erro(
            StatusCode::BAD_REQUEST,
            "O alerta de offline precisa de pelo menos 1 minuto.".into(),
        ));
    }
    let resultado = sqlx::query(ATUALIZAR_REGRA_ALERTA)
        .bind(tipo)
        .bind(regra.limite)
        .bind(regra.minutos)
        .bind(regra.ativo)
        .execute(&app.banco)
        .await?;
    atualizada(resultado, regra_ausente)
}

#[derive(Deserialize)]
pub struct RegraEvento {
    ativo: bool,
}

pub async fn alterar_regra_evento(
    State(app): State<App>,
    _: Admin,
    Path(tipo): Path<String>,
    Corpo(regra): Corpo<RegraEvento>,
) -> Result<StatusCode, Erro> {
    if !matches!(
        tipo.as_str(),
        "dispositivo-cadastrado" | "dispositivo-removido" | "comando-enviado" | "agente-atualizado"
    ) {
        return Err(Erro::invalido());
    }
    let resultado = sqlx::query(ATUALIZAR_REGRA_EVENTO)
        .bind(tipo)
        .bind(regra.ativo)
        .execute(&app.banco)
        .await?;
    atualizada(resultado, regra_ausente)
}

fn regra_ausente() -> Erro {
    Erro(StatusCode::NOT_FOUND, "Regra não encontrada.".into())
}
