pub mod artefato;
pub mod protocolo;

#[cfg(any(feature = "agente", feature = "servidor"))]
pub fn endereco_servidor(endereco: &str) -> anyhow::Result<String> {
    use anyhow::{Context, ensure};

    let endereco = endereco.trim().trim_end_matches('/');
    let url = url::Url::parse(endereco).context("use https://host:porta")?;
    let host = url.host_str().unwrap_or_default();
    ensure!(
        !host.is_empty()
            && host
                .bytes()
                .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'.' | b'-'))
            && (url.scheme() == "https"
                || matches!((url.scheme(), host), ("http", "localhost" | "127.0.0.1")))
            && url.username().is_empty()
            && url.password().is_none()
            && url.path() == "/"
            && url.query().is_none()
            && url.fragment().is_none(),
        "endereço inválido: use https://host:porta"
    );
    let (_, autoridade) = endereco
        .split_once("://")
        .context("use https://host:porta")?;
    ensure!(
        autoridade
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'.' | b'-' | b':')),
        "endereço inválido: use https://host:porta"
    );
    Ok(endereco.to_owned())
}
