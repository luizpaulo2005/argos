use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use argos::{
    artefato,
    protocolo::{
        Amostra, Cadastro, Comando, Inventario, RespostaCadastro, RespostaMetricas, TipoComando,
    },
};
use axum::{
    Json,
    extract::{Path, Request, State},
    http::{HeaderValue, StatusCode, header},
    response::{IntoResponse, Response},
};
use ring::rand::{SecureRandom, SystemRandom};
use serde_json::{Value, json};
use sqlx::types::Json as DbJson;
use tower::ServiceExt;
use tower_http::services::ServeFile;
use uuid::Uuid;

use crate::{
    App, Corpo, Erro,
    auth::{self, Admin, TokenAgente},
    db::{self, consultas},
};

pub async fn cadastrar(
    State(app): State<App>,
    Corpo(cadastro): Corpo<Cadastro>,
) -> Result<(StatusCode, Json<RespostaCadastro>), Erro> {
    if cadastro.token_cadastro.chars().count() > 128 || !cadastro.sistema.valido() {
        return Err(Erro::invalido());
    }
    if !cadastro_liberado(&app, Instant::now()) {
        return Err(Erro(
            StatusCode::TOO_MANY_REQUESTS,
            "Muitos cadastros em sequência; tente de novo em 1 minuto.".into(),
        ));
    }
    if !auth::cadastro_valido(&app.config.enroll_token, &cadastro.token_cadastro, agora()) {
        return Err(Erro(
            StatusCode::UNAUTHORIZED,
            "Token de cadastro inválido ou expirado; copie o comando de novo no painel.".into(),
        ));
    }

    let mut aleatorio = [0u8; 32];
    SystemRandom::new()
        .fill(&mut aleatorio)
        .map_err(|_| Erro::interno("falha ao gerar token"))?;
    let token = hex::encode(aleatorio);
    let sistema = cadastro.sistema;
    let mut tx = app.banco.begin().await?;
    let id: Uuid = sqlx::query_scalar(consultas::CRIAR_DISPOSITIVO)
        .bind(&sistema.hostname)
        .bind(&sistema.hostname)
        .bind(&sistema.ip)
        .bind(&sistema.sistema)
        .bind(&sistema.plataforma)
        .bind(&sistema.versao_sistema)
        .bind(&sistema.kernel)
        .bind(&sistema.arquitetura)
        .bind(&sistema.versao_agente)
        .bind(auth::hash_token(&token))
        .fetch_one(&mut *tx)
        .await?;
    db::evento(
        &mut tx,
        "dispositivo-cadastrado",
        Some(id),
        &sistema.hostname,
        None,
        &format!("{} · {}", sistema.plataforma, sistema.ip),
    )
    .await?;
    tx.commit().await?;
    Ok((StatusCode::CREATED, Json(RespostaCadastro { token })))
}

fn cadastro_liberado(app: &App, agora: Instant) -> bool {
    let mut janela = app.cadastros.lock().expect("janela de cadastro");
    if agora.duration_since(janela.0) >= Duration::from_secs(60) {
        *janela = (agora, 0);
    }
    janela.1 = janela.1.saturating_add(1);
    janela.1 <= 30
}

fn agora() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
}

pub async fn comando_instalacao(State(app): State<App>, _: Admin) -> impl IntoResponse {
    let url = &app.config.url_publica;
    let token = auth::token_cadastro(&app.config.enroll_token, agora());
    let argumentos = format!("instalar --servidor {url} --token-cadastro {token}");
    let linux = format!(
        concat!(
            "S=$(uname -s | tr A-Z a-z); A=$(uname -m | sed 's/x86_64/amd64/;s/aarch64/arm64/'); ",
            "sudo mkdir -p /usr/local/bin && sudo curl -fsSL -o /usr/local/bin/argos-agente ",
            "{0}/agente/download/argos-agente-$S-$A && sudo chmod +x /usr/local/bin/argos-agente && ",
            "sudo /usr/local/bin/argos-agente {1}"
        ),
        url, argumentos
    );
    let windows = format!(
        concat!(
            "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; ",
            "$d=\"$env:ProgramFiles\\Argos\"; New-Item -ItemType Directory -Force $d | Out-Null; ",
            "Invoke-WebRequest {0}/agente/download/argos-agente-windows-amd64.exe -OutFile \"$d\\argos-agente.exe\"; ",
            "& \"$d\\argos-agente.exe\" {1}"
        ),
        url, argumentos
    );
    (
        [(header::CACHE_CONTROL, "no-store")],
        Json(json!({ "linux": linux, "windows": windows, "servidor": url })),
    )
}

pub async fn baixar(
    State(app): State<App>,
    Path(arquivo): Path<String>,
    req: Request,
) -> Result<Response, Erro> {
    let nao_encontrado = || Erro(StatusCode::NOT_FOUND, "Binário não encontrado.".into());
    if !artefato::nome_binario_valido(&arquivo) {
        return Err(nao_encontrado());
    }
    let caminho = app.config.dist.join(&arquivo);
    let hash = {
        let caminho = caminho.clone();
        tokio::task::spawn_blocking(move || artefato::hash_arquivo(&caminho))
            .await
            .map_err(Erro::interno)?
    }
    .map_err(|erro| {
        if erro.kind() == std::io::ErrorKind::NotFound {
            nao_encontrado()
        } else {
            Erro::interno(erro)
        }
    })?;
    let etag = artefato::etag(hash);
    let inalterado = req
        .headers()
        .get_all(header::IF_NONE_MATCH)
        .iter()
        .filter_map(|valor| valor.to_str().ok())
        .flat_map(|tags| tags.split(','))
        .map(str::trim)
        .any(|tag| tag == "*" || tag.trim_start_matches("W/") == etag);
    let mut resposta = if inalterado {
        StatusCode::NOT_MODIFIED.into_response()
    } else {
        ServeFile::new(caminho)
            .oneshot(req)
            .await
            .expect("ServeFile é infalível")
            .into_response()
    };
    if resposta.status().is_success() || resposta.status() == StatusCode::NOT_MODIFIED {
        let headers = resposta.headers_mut();
        if let Ok(assinatura) =
            tokio::fs::read_to_string(app.config.dist.join(format!("{arquivo}.sig"))).await
            && let Ok(valor) = HeaderValue::from_str(assinatura.trim())
        {
            headers.insert("x-assinatura", valor);
        }
        headers.insert(
            header::ETAG,
            HeaderValue::from_str(&etag).expect("ETag hexadecimal"),
        );
        if resposta.status() != StatusCode::NOT_MODIFIED {
            resposta.headers_mut().insert(
                header::CONTENT_TYPE,
                HeaderValue::from_static("application/octet-stream"),
            );
        }
    }
    Ok(resposta)
}

fn token_invalido() -> Erro {
    Erro(StatusCode::UNAUTHORIZED, "Token do agente inválido.".into())
}

pub async fn metricas(
    State(app): State<App>,
    TokenAgente(token): TokenAgente,
    Corpo(amostra): Corpo<Amostra>,
) -> Result<Json<RespostaMetricas>, Erro> {
    if !amostra.valida() {
        return Err(Erro::invalido());
    }
    let sistema = &amostra.sistema;
    let temperatura = (amostra.temperatura_cpu > 0.0).then_some(amostra.temperatura_cpu);
    let carga = amostra.bateria.as_ref().map(|bateria| bateria.carga);
    let mut tx = app.banco.begin().await?;
    let (id, nome, anterior): (Uuid, String, String) =
        sqlx::query_as(consultas::ATUALIZAR_DISPOSITIVO)
            .bind(token)
            .bind(&sistema.hostname)
            .bind(&sistema.ip)
            .bind(&sistema.sistema)
            .bind(&sistema.plataforma)
            .bind(&sistema.versao_sistema)
            .bind(&sistema.kernel)
            .bind(&sistema.arquitetura)
            .bind(&sistema.versao_agente)
            .bind(amostra.cpu_uso)
            .bind(amostra.memoria_usada)
            .bind(amostra.memoria_total)
            .bind(amostra.uptime)
            .bind(DbJson(&amostra.discos))
            .bind(temperatura)
            .bind(DbJson(&amostra.temperaturas))
            .bind(amostra.bateria.as_ref().map(DbJson))
            .fetch_optional(&mut *tx)
            .await?
            .ok_or_else(token_invalido)?;

    sqlx::query(consultas::INSERIR_METRICA)
        .bind(id)
        .bind(amostra.cpu_uso)
        .bind(amostra.load1)
        .bind(amostra.memoria_usada)
        .bind(amostra.memoria_total)
        .bind(amostra.swap_usada)
        .bind(amostra.swap_total)
        .bind(amostra.rede_recebidos_bps)
        .bind(amostra.rede_enviados_bps)
        .bind(temperatura)
        .bind(carga)
        .execute(&mut *tx)
        .await?;
    if anterior != sistema.versao_agente {
        db::evento(
            &mut tx,
            "agente-atualizado",
            Some(id),
            &nome,
            None,
            &format!("{anterior} → {}", sistema.versao_agente),
        )
        .await?;
    }

    let pendente: Option<(Uuid, String)> = sqlx::query_as(consultas::RETIRAR_COMANDO)
        .bind(id)
        .fetch_optional(&mut *tx)
        .await?;
    let comando = pendente
        .map(|(id, tipo)| {
            serde_json::from_value::<TipoComando>(Value::String(tipo))
                .map(|tipo| Comando { id, tipo })
                .map_err(Erro::interno)
        })
        .transpose()?;
    tx.commit().await?;
    Ok(Json(RespostaMetricas { comando }))
}

pub async fn inventario(
    State(app): State<App>,
    TokenAgente(token): TokenAgente,
    Corpo(inventario): Corpo<Inventario>,
) -> Result<StatusCode, Erro> {
    if !inventario.valido() {
        return Err(Erro::invalido());
    }
    let resultado = sqlx::query(consultas::ATUALIZAR_INVENTARIO)
        .bind(token)
        .bind(DbJson(inventario))
        .execute(&app.banco)
        .await?;
    if resultado.rows_affected() == 0 {
        return Err(token_invalido());
    }
    Ok(StatusCode::NO_CONTENT)
}
