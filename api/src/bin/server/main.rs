mod agente;
mod alertas;
mod auth;
mod contrato;
mod db;
mod painel;

use std::{
    env,
    io::{self, Write},
    path::PathBuf,
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};

use anyhow::{Context, ensure};
use axum::{
    Json, Router,
    extract::{FromRequest, Request, State, rejection::JsonRejection},
    http::{HeaderValue, Method, StatusCode, header},
    middleware::{self, Next},
    response::{Html, IntoResponse, Response},
    routing::{get, post, put},
};
use ring::hmac;
use serde::de::DeserializeOwned;
use serde_json::json;
use sqlx::{PgPool, postgres::PgPoolOptions};

#[derive(Clone)]
struct App {
    banco: PgPool,
    config: Arc<Config>,
    cadastros: Arc<Mutex<(Instant, u32)>>,
}

struct Config {
    producao: bool,
    origens: Vec<HeaderValue>,
    url_publica: String,
    auth_secret: hmac::Key,
    enroll_token: hmac::Key,
    dist: PathBuf,
    telegram: Option<(String, String)>,
}

impl Config {
    fn do_ambiente() -> anyhow::Result<Self> {
        let url_publica = argos::endereco_servidor(&obrigatoria("API_PUBLIC_URL")?)?;
        let web_url = obrigatoria("WEB_URL")?;
        let extras = env::var("ALLOWED_ORIGINS").unwrap_or_default();
        let origens = std::iter::once(web_url.as_str())
            .chain(extras.split(','))
            .map(str::trim)
            .filter(|origem| !origem.is_empty())
            .map(HeaderValue::from_str)
            .collect::<Result<Vec<_>, _>>()?;
        let telegram = env::var("TELEGRAM_BOT_TOKEN")
            .ok()
            .filter(|v| !v.is_empty())
            .zip(env::var("TELEGRAM_CHAT_ID").ok().filter(|v| !v.is_empty()));
        Ok(Self {
            producao: env::var("APP_ENV").as_deref() == Ok("production"),
            origens,
            url_publica,
            auth_secret: segredo("BETTER_AUTH_SECRET")?,
            enroll_token: segredo("AGENT_ENROLL_TOKEN")?,
            dist: opcional("AGENT_DIST_DIR", "dist").into(),
            telegram,
        })
    }
}

fn segredo(nome: &str) -> anyhow::Result<hmac::Key> {
    let valor = obrigatoria(nome)?;
    ensure!(
        valor.len() >= 32,
        "{nome} precisa de pelo menos 32 caracteres"
    );
    Ok(hmac::Key::new(hmac::HMAC_SHA256, valor.as_bytes()))
}

fn obrigatoria(nome: &str) -> anyhow::Result<String> {
    env::var(nome)
        .ok()
        .filter(|v| !v.is_empty())
        .with_context(|| format!("variável {nome} não definida"))
}

fn opcional(nome: &str, padrao: &str) -> String {
    env::var(nome)
        .ok()
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| padrao.to_owned())
}

fn main() -> anyhow::Result<()> {
    let comando = env::args().nth(1);
    if comando.as_deref() == Some("openapi") {
        return Ok(io::stdout().write_all(contrato::OPENAPI.as_bytes())?);
    }
    dotenvy::dotenv().ok();
    iniciar(comando.as_deref())
}

#[tokio::main]
async fn iniciar(comando: Option<&str>) -> anyhow::Result<()> {
    match comando {
        Some("migrar") => {
            let pool = PgPoolOptions::new()
                .connect(&obrigatoria("DATABASE_URL")?)
                .await?;
            db::migrar(&pool).await?;
            println!("Migrations aplicadas.");
        }
        None => {
            tracing_subscriber::fmt().with_writer(io::stderr).init();
            let config = Arc::new(Config::do_ambiente()?);
            let banco = PgPoolOptions::new()
                .connect(&obrigatoria("DATABASE_URL")?)
                .await?;
            let app = App {
                banco,
                config,
                cadastros: Arc::new(Mutex::new((Instant::now(), 0))),
            };
            let host = opcional("SERVER_HOST", "0.0.0.0");
            let porta: u16 = opcional("SERVER_PORT", "3333")
                .parse()
                .context("SERVER_PORT inválida")?;
            let listener = tokio::net::TcpListener::bind((host.as_str(), porta)).await?;
            tracing::info!(endereco = %listener.local_addr()?, "API ouvindo");
            tokio::spawn(alertas::iniciar(app.clone()));
            axum::serve(listener, rotas(app)).await?;
        }
        Some(_) => anyhow::bail!("use: argos-server [openapi | migrar]"),
    }
    Ok(())
}

fn rotas(app: App) -> Router {
    let mut api = Router::new()
        .route("/agente/cadastro", post(agente::cadastrar))
        .route("/agente/metricas", post(agente::metricas))
        .route("/agente/inventario", post(agente::inventario))
        .route(
            "/agente/comando-instalacao",
            get(agente::comando_instalacao),
        )
        .route("/agente/download/{arquivo}", get(agente::baixar))
        .route("/dispositivo", get(painel::dispositivos))
        .route(
            "/dispositivo/atualizar-agentes",
            post(painel::atualizar_agentes),
        )
        .route(
            "/dispositivo/{id}",
            get(painel::dispositivo)
                .patch(painel::renomear)
                .delete(painel::remover),
        )
        .route("/dispositivo/{id}/comando", post(painel::enviar_comando))
        .route("/dispositivo/{id}/metricas", get(painel::serie))
        .route("/dispositivo/{id}/pessoal", put(painel::marcar_pessoal))
        .route("/alerta", get(painel::alertas))
        .route("/alerta/regra", get(painel::regras_alerta))
        .route("/alerta/regra/{tipo}", put(painel::alterar_regra_alerta))
        .route("/evento", get(painel::eventos))
        .route("/evento/regra", get(painel::regras_evento))
        .route("/evento/regra/{tipo}", put(painel::alterar_regra_evento))
        .route("/schemas/{nome}", get(contrato::esquema));

    if !app.config.producao {
        api = api
            .route("/openapi.json", get(contrato::json))
            .route("/openapi.yaml", get(contrato::yaml))
            .route("/openapi-3.0.json", get(contrato::json_30))
            .route("/openapi-3.0.yaml", get(contrato::yaml_30))
            .route("/docs", get(|| async { Html(include_str!("docs.html")) }));
    }

    api.fallback(|| async { Erro(StatusCode::NOT_FOUND, "Rota não encontrada.".into()) })
        .layer(middleware::from_fn_with_state(app.clone(), seguranca))
        .with_state(app)
}

async fn seguranca(State(app): State<App>, req: Request, next: Next) -> Response {
    let origem = req.headers().get(header::ORIGIN).cloned();
    let permitida = origem
        .as_ref()
        .filter(|origem| app.config.origens.contains(origem));
    let leitura = matches!(*req.method(), Method::GET | Method::HEAD | Method::OPTIONS);
    let mut resposta = if req.method() == Method::OPTIONS && permitida.is_some() {
        (
            StatusCode::NO_CONTENT,
            [
                (
                    header::ACCESS_CONTROL_ALLOW_METHODS,
                    "GET, POST, PUT, PATCH, DELETE",
                ),
                (header::ACCESS_CONTROL_ALLOW_HEADERS, "Content-Type"),
            ],
        )
            .into_response()
    } else if !leitura && origem.is_some() && permitida.is_none() {
        Erro(StatusCode::FORBIDDEN, "Origem não permitida.".into()).into_response()
    } else {
        tokio::time::timeout(Duration::from_secs(30), next.run(req))
            .await
            .unwrap_or_else(|_| {
                Erro(
                    StatusCode::GATEWAY_TIMEOUT,
                    "Tempo limite da operação excedido.".into(),
                )
                .into_response()
            })
    };
    let headers = resposta.headers_mut();
    headers.append(header::VARY, HeaderValue::from_static("Origin"));
    headers.insert(
        header::X_CONTENT_TYPE_OPTIONS,
        HeaderValue::from_static("nosniff"),
    );
    headers.insert(header::X_FRAME_OPTIONS, HeaderValue::from_static("DENY"));
    headers.insert(
        header::REFERRER_POLICY,
        HeaderValue::from_static("no-referrer"),
    );
    if let Some(origem) = permitida {
        headers.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, origem.clone());
        headers.insert(
            header::ACCESS_CONTROL_ALLOW_CREDENTIALS,
            HeaderValue::from_static("true"),
        );
    }
    resposta
}

struct Erro(StatusCode, String);

impl Erro {
    fn invalido() -> Self {
        Self(StatusCode::UNPROCESSABLE_ENTITY, "Dados inválidos.".into())
    }
    fn interno(erro: impl std::fmt::Display) -> Self {
        tracing::error!(%erro, "Erro na API");
        Self(
            StatusCode::INTERNAL_SERVER_ERROR,
            "Erro interno do servidor.".into(),
        )
    }
}

impl From<sqlx::Error> for Erro {
    fn from(erro: sqlx::Error) -> Self {
        Self::interno(erro)
    }
}

impl IntoResponse for Erro {
    fn into_response(self) -> Response {
        (self.0, Json(json!({ "message": self.1 }))).into_response()
    }
}

struct Corpo<T>(T);

impl<T: DeserializeOwned> FromRequest<App> for Corpo<T> {
    type Rejection = Erro;

    async fn from_request(req: Request, app: &App) -> Result<Self, Erro> {
        let Json(dados) =
            Json::<T>::from_request(req, app)
                .await
                .map_err(|erro: JsonRejection| match erro.status() {
                    StatusCode::UNPROCESSABLE_ENTITY => Erro::invalido(),
                    status => Erro(status, "Corpo da requisição inválido.".into()),
                })?;
        Ok(Self(dados))
    }
}
