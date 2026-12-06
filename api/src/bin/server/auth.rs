use axum::{
    extract::FromRequestParts,
    http::{HeaderMap, StatusCode, header, request::Parts},
};
use base64::{
    Engine,
    engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD},
};
use ring::{digest, hmac};

use crate::{App, Erro, db::consultas};

pub struct Usuario {
    pub id: String,
    pub nome: String,
    papel: String,
    dois_fatores: bool,
}

impl FromRequestParts<App> for Usuario {
    type Rejection = Erro;

    async fn from_request_parts(partes: &mut Parts, app: &App) -> Result<Self, Erro> {
        let token = token_sessao(&partes.headers, &app.config.auth_secret)
            .ok_or(Erro(StatusCode::UNAUTHORIZED, "Não autenticado.".into()))?;
        let (id, nome, papel, dois_fatores) = sqlx::query_as(consultas::OBTER_SESSAO)
            .bind(token)
            .fetch_optional(&app.banco)
            .await?
            .ok_or(Erro(StatusCode::UNAUTHORIZED, "Sessão expirada.".into()))?;
        Ok(Self {
            id,
            nome,
            papel,
            dois_fatores,
        })
    }
}

pub struct Admin(pub Usuario);

impl FromRequestParts<App> for Admin {
    type Rejection = Erro;

    async fn from_request_parts(partes: &mut Parts, app: &App) -> Result<Self, Erro> {
        let usuario = Usuario::from_request_parts(partes, app).await?;
        if usuario.papel != "admin" {
            return Err(Erro(
                StatusCode::FORBIDDEN,
                "Apenas administradores podem fazer isso.".into(),
            ));
        }
        if !usuario.dois_fatores {
            return Err(Erro(
                StatusCode::FORBIDDEN,
                "Ative a verificação em duas etapas em Segurança da conta para fazer isso.".into(),
            ));
        }
        Ok(Self(usuario))
    }
}

fn token_sessao(cabecalhos: &HeaderMap, segredo: &hmac::Key) -> Option<String> {
    let cookies = cabecalhos.get_all(header::COOKIE);
    let valor = [
        "__Secure-better-auth.session_token",
        "better-auth.session_token",
    ]
    .into_iter()
    .find_map(|nome| {
        cookies
            .iter()
            .filter_map(|valor| valor.to_str().ok())
            .flat_map(|linha| linha.split(';'))
            .filter_map(|cookie| cookie.trim().split_once('='))
            .find(|(chave, _)| *chave == nome)
            .map(|(_, valor)| valor)
    })?;
    let valor = percent_encoding::percent_decode_str(valor.trim_matches('"'))
        .decode_utf8()
        .ok()?;
    let (token, tag) = valor.rsplit_once('.')?;
    let tag = STANDARD
        .decode(tag)
        .or_else(|_| URL_SAFE_NO_PAD.decode(tag))
        .ok()?;
    if token.is_empty() || hmac::verify(segredo, token.as_bytes(), &tag).is_err() {
        return None;
    }
    Some(token.to_owned())
}

pub fn token_cadastro(segredo: &hmac::Key, agora: u64) -> String {
    let expira = agora + 3600;
    let assinatura = hmac::sign(segredo, format!("cadastro-agente:{expira}").as_bytes());
    format!("{expira}.{}", hex::encode(assinatura.as_ref()))
}

pub fn cadastro_valido(segredo: &hmac::Key, token: &str, agora: u64) -> bool {
    let Some((expira, assinatura)) = token.split_once('.') else {
        return false;
    };
    let Ok(segundos) = expira.parse::<u64>() else {
        return false;
    };
    let Ok(assinatura) = hex::decode(assinatura) else {
        return false;
    };
    segundos >= agora
        && hmac::verify(
            segredo,
            format!("cadastro-agente:{expira}").as_bytes(),
            &assinatura,
        )
        .is_ok()
}

pub fn hash_token(token: &str) -> String {
    hex::encode(digest::digest(&digest::SHA256, token.as_bytes()).as_ref())
}

pub struct TokenAgente(pub String);

impl FromRequestParts<App> for TokenAgente {
    type Rejection = Erro;

    async fn from_request_parts(partes: &mut Parts, _: &App) -> Result<Self, Erro> {
        let token = partes
            .headers
            .get(header::AUTHORIZATION)
            .and_then(|valor| valor.to_str().ok())
            .and_then(|valor| valor.strip_prefix("Bearer "))
            .filter(|valor| !valor.is_empty())
            .ok_or(Erro(
                StatusCode::UNAUTHORIZED,
                "Token do agente ausente.".into(),
            ))?;
        Ok(Self(hash_token(token)))
    }
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn aceita_cookie_do_painel_e_confere_assinatura() {
        let segredo = hmac::Key::new(hmac::HMAC_SHA256, b"segredo-de-teste-do-painel");
        let tag = STANDARD.encode(hmac::sign(&segredo, b"token.com.pontos").as_ref());
        let codificado =
            percent_encoding::utf8_percent_encode(&tag, percent_encoding::NON_ALPHANUMERIC);
        let mut headers = HeaderMap::new();
        headers.insert(
            header::COOKIE,
            format!("foo=bar; __Secure-better-auth.session_token=token.com.pontos.{codificado}")
                .parse()
                .unwrap(),
        );
        assert_eq!(
            token_sessao(&headers, &segredo).as_deref(),
            Some("token.com.pontos")
        );
        headers.insert(
            header::COOKIE,
            "better-auth.session_token=token.assinatura"
                .parse()
                .unwrap(),
        );
        assert_eq!(token_sessao(&headers, &segredo), None);
    }

    #[test]
    fn confere_prazo_de_cadastro() {
        let segredo = hmac::Key::new(hmac::HMAC_SHA256, b"segredo-de-teste-do-cadastro");
        let token = token_cadastro(&segredo, 1_000);
        assert!(cadastro_valido(&segredo, &token, 4_600));
        assert!(!cadastro_valido(&segredo, &token, 4_601));
        assert!(!cadastro_valido(
            &segredo,
            &token.replace("4600", "4601"),
            4_601
        ));
    }
}
