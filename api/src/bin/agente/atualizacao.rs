use std::{
    env, fs,
    path::{Path, PathBuf},
    time::Duration,
};

use anyhow::{Context, anyhow, ensure};
use argos::artefato;
use base64::{Engine, engine::general_purpose::STANDARD};
use reqwest::{Client, StatusCode, header};
use ring::{digest, signature};
use tokio::io::AsyncWriteExt;

const PUBLICA: Option<&str> = include!(concat!(env!("OUT_DIR"), "/chave-publica.rs"));
const TAMANHO_MAXIMO: usize = 128 * 1024 * 1024;

pub fn chave() -> anyhow::Result<[u8; 32]> {
    let publica = PUBLICA.context("agente compilado sem chave pública. Rode pnpm agente:chave ou forneça cmd/agente/assinatura.pub")?;
    STANDARD
        .decode(publica)?
        .try_into()
        .map_err(|_| anyhow!("chave pública Ed25519 inválida"))
}

pub struct Download {
    cliente: Client,
}

impl Download {
    pub fn novo() -> anyhow::Result<Self> {
        Ok(Self {
            cliente: super::cliente(Duration::from_secs(300))?,
        })
    }

    pub async fn atualizar(
        &self,
        servidor: &str,
        executavel: &Path,
        chave: &[u8; 32],
    ) -> anyhow::Result<bool> {
        let hash = artefato::hash_arquivo(executavel)?;
        let nome = format!(
            "argos-agente-{}-{}{}",
            super::coleta::sistema_os(),
            super::coleta::arquitetura(),
            env::consts::EXE_SUFFIX
        );
        let mut resposta = self
            .cliente
            .get(format!("{servidor}/agente/download/{nome}"))
            .header(header::IF_NONE_MATCH, artefato::etag(hash))
            .send()
            .await?;
        match resposta.status() {
            StatusCode::NOT_MODIFIED | StatusCode::NOT_FOUND => return Ok(false),
            StatusCode::OK => (),
            status => anyhow::bail!("API respondeu {status}"),
        }
        let assinatura = resposta
            .headers()
            .get("x-assinatura")
            .context("API não enviou a assinatura do agente")?
            .to_str()?
            .to_owned();
        let etag = resposta
            .headers()
            .get(header::ETAG)
            .context("API não enviou o ETag do agente")?
            .to_str()?
            .to_owned();
        let temporario = tempfile::Builder::new()
            .prefix(".argos-agente-")
            .suffix(env::consts::EXE_SUFFIX)
            .tempfile_in(executavel.parent().context("executável sem diretório")?)?;
        let (arquivo, caminho) = temporario.into_parts();
        let mut arquivo = tokio::fs::File::from_std(arquivo);
        let mut hash = digest::Context::new(&digest::SHA256);
        let mut tamanho = 0;
        while let Some(bloco) = resposta.chunk().await? {
            tamanho += bloco.len();
            ensure!(
                tamanho <= TAMANHO_MAXIMO,
                "binário do agente ultrapassa o tamanho máximo"
            );
            hash.update(&bloco);
            arquivo.write_all(&bloco).await?;
        }
        arquivo.sync_all().await?;
        drop(arquivo);
        verificar(hash.finish(), &etag, &assinatura, chave)?;
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            fs::set_permissions(&caminho, fs::Permissions::from_mode(0o755))?;
        }
        super::capturar(&caminho, &["versao"], Duration::from_secs(10))
            .await
            .context("binário novo não executa")?;
        substituir(executavel, caminho)?;
        Ok(true)
    }
}

fn verificar(
    hash: digest::Digest,
    etag: &str,
    assinatura: &str,
    chave: &[u8; 32],
) -> anyhow::Result<()> {
    ensure!(
        artefato::etag(hash) == etag,
        "download corrompido (SHA-256 diferente do ETag)"
    );
    let assinatura = STANDARD
        .decode(assinatura)
        .context("assinatura fora do formato Base64")?;
    signature::UnparsedPublicKey::new(&signature::ED25519, chave)
        .verify(hash.as_ref(), &assinatura)
        .map_err(|_| anyhow!("assinatura do binário inválida"))
}

fn arquivo_antigo(executavel: &Path) -> PathBuf {
    let mut nome = executavel.as_os_str().to_owned();
    nome.push(".antigo");
    nome.into()
}

pub fn limpar_antigo(executavel: &Path) {
    let _ = fs::remove_file(arquivo_antigo(executavel));
}

fn substituir(executavel: &Path, novo: tempfile::TempPath) -> anyhow::Result<()> {
    limpar_antigo(executavel);
    let antigo = arquivo_antigo(executavel);
    #[cfg(windows)]
    fs::rename(executavel, &antigo)?;
    #[cfg(unix)]
    fs::hard_link(executavel, &antigo)?;
    if let Err(erro) = novo.persist(executavel) {
        #[cfg(windows)]
        fs::rename(&antigo, executavel).context("falha ao recolocar o agente anterior")?;
        #[cfg(unix)]
        limpar_antigo(executavel);
        return Err(erro).context("falha ao instalar o novo executável");
    }
    Ok(())
}

#[cfg(unix)]
pub fn reiniciar(atual: &Path) -> anyhow::Result<()> {
    use std::os::unix::process::CommandExt;
    let argumentos: Vec<_> = env::args_os().skip(1).collect();
    let erro = std::process::Command::new(atual).args(&argumentos).exec();
    let antigo = arquivo_antigo(atual);
    if antigo.exists() {
        fs::rename(antigo, atual).context("falha ao restaurar o agente anterior")?;
    }
    Err(erro).context("falha ao reiniciar o processo do agente")
}

#[cfg(test)]
mod testes {
    use super::*;
    use ring::signature::{Ed25519KeyPair, KeyPair};

    #[test]
    fn aceita_apenas_arquivo_assinado_e_com_hash_correto() {
        let hash = digest::digest(&digest::SHA256, b"binario de teste");
        let par = Ed25519KeyPair::from_seed_unchecked(&[7; 32]).unwrap();
        let publica: &[u8; 32] = par.public_key().as_ref().try_into().unwrap();
        let assinatura = STANDARD.encode(par.sign(hash.as_ref()).as_ref());
        assert!(verificar(hash, &artefato::etag(hash), &assinatura, publica).is_ok());
        assert!(verificar(hash, "diferente", &assinatura, publica).is_err());
        let outro = digest::digest(&digest::SHA256, b"binario alterado");
        assert!(verificar(outro, &artefato::etag(outro), &assinatura, publica).is_err());
    }
}
