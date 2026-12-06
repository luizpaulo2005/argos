use std::sync::OnceLock;

use axum::{Json, extract::Path, http::header, response::IntoResponse};
use serde_json::{Map, Value};

pub const OPENAPI: &str = include_str!("../../openapi.json");

pub async fn json() -> impl IntoResponse {
    (
        [(header::CONTENT_TYPE, "application/openapi+json")],
        OPENAPI,
    )
}

pub async fn json_30() -> impl IntoResponse {
    (
        [(header::CONTENT_TYPE, "application/openapi+json")],
        versao_30(),
    )
}

pub async fn yaml() -> impl IntoResponse {
    // JSON também é uma representação YAML 1.2 da especificação.
    (
        [(header::CONTENT_TYPE, "application/openapi+yaml")],
        OPENAPI,
    )
}

pub async fn yaml_30() -> impl IntoResponse {
    (
        [(header::CONTENT_TYPE, "application/openapi+yaml")],
        versao_30(),
    )
}

pub async fn esquema(Path(nome): Path<String>) -> Json<Value> {
    let nome = nome.strip_suffix(".json").unwrap_or(&nome);
    let mut esquema = documento()["components"]["schemas"][nome].clone();
    percorrer(&mut esquema, &|objeto| {
        if let Some(Value::String(referencia)) = objeto.get_mut("$ref")
            && let Some(nome) = referencia.strip_prefix("#/components/schemas/")
        {
            *referencia = format!("/schemas/{nome}.json");
        }
    });
    Json(esquema)
}

fn documento() -> &'static Value {
    static DOCUMENTO: OnceLock<Value> = OnceLock::new();
    DOCUMENTO.get_or_init(|| serde_json::from_str(OPENAPI).expect("contrato OpenAPI embutido"))
}

fn versao_30() -> &'static str {
    static DOCUMENTO: OnceLock<String> = OnceLock::new();
    DOCUMENTO.get_or_init(|| {
        let mut doc = documento().clone();
        doc["openapi"] = Value::String("3.0.3".into());
        percorrer(&mut doc, &|objeto| {
            if let Some(Value::Array(tipos)) = objeto.get("type").cloned() {
                if let Some(tipo) = tipos.iter().rfind(|tipo| *tipo != "null") {
                    objeto.insert("type".into(), tipo.clone());
                }
                if tipos.iter().any(|tipo| tipo == "null") {
                    objeto.insert("nullable".into(), Value::Bool(true));
                }
            }
            if let Some(exemplos) = objeto.get("examples").and_then(Value::as_array)
                && let Some(exemplo) = exemplos.first().cloned()
            {
                if exemplos.len() == 1 {
                    objeto.remove("examples");
                }
                objeto.insert("example".into(), exemplo);
            }
        });
        serde_json::to_string_pretty(&doc).expect("contrato OpenAPI 3.0")
    })
}

fn percorrer(valor: &mut Value, visitar: &impl Fn(&mut Map<String, Value>)) {
    match valor {
        Value::Object(objeto) => {
            visitar(objeto);
            for filho in objeto.values_mut() {
                percorrer(filho, visitar);
            }
        }
        Value::Array(itens) => {
            for item in itens {
                percorrer(item, visitar);
            }
        }
        _ => (),
    }
}
