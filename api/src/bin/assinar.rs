use std::{
    env, fs,
    io::Write,
    path::{Path, PathBuf},
};

use anyhow::{Context, anyhow, ensure};
use argos::artefato;
use base64::{Engine, engine::general_purpose::STANDARD};
use ring::{
    rand::{SecureRandom, SystemRandom},
    signature::{Ed25519KeyPair, KeyPair},
};

const PUBLICA: &str = "cmd/agente/assinatura.pub";

fn main() -> anyhow::Result<()> {
    dotenvy::dotenv().ok();
    let privada = env::var_os("AGENT_SIGNING_KEY")
        .filter(|v| !v.is_empty())
        .map(PathBuf::from)
        .context("defina AGENT_SIGNING_KEY com o caminho da chave privada")?;
    match env::args().nth(1).as_deref() {
        Some("chave") => gerar(&privada),
        Some("publica") => gravar_publica(&ler_chave(&privada)?),
        None => {
            let pasta = env::var_os("AGENT_DIST_DIR")
                .filter(|v| !v.is_empty())
                .map(PathBuf::from)
                .unwrap_or_else(|| "dist".into());
            assinar(&ler_chave(&privada)?, &pasta)
        }
        Some(_) => Err(anyhow!("use: argos-assinar [chave | publica]")),
    }
}

fn gerar(caminho: &Path) -> anyhow::Result<()> {
    let pasta = caminho
        .parent()
        .filter(|v| !v.as_os_str().is_empty())
        .unwrap_or(Path::new("."));
    fs::create_dir_all(pasta)?;
    let mut semente = [0u8; 32];
    SystemRandom::new()
        .fill(&mut semente)
        .map_err(|_| anyhow!("falha ao gerar chave"))?;
    let chave = Ed25519KeyPair::from_seed_unchecked(&semente)
        .map_err(|_| anyhow!("chave Ed25519 inválida"))?;
    let mut arquivo = tempfile::NamedTempFile::new_in(pasta)?;
    writeln!(arquivo, "{}", STANDARD.encode(semente))?;
    arquivo.as_file().sync_all()?;
    arquivo
        .persist_noclobber(caminho)
        .context("não foi possível criar a chave privada (já existe?)")?;
    gravar_publica(&chave)?;
    println!(
        "Chave privada gravada em {}. Guarde uma cópia.",
        caminho.display()
    );
    Ok(())
}

fn ler_chave(caminho: &Path) -> anyhow::Result<Ed25519KeyPair> {
    let chave = fs::read_to_string(caminho).context("leitura da chave privada do agente")?;
    let semente = STANDARD
        .decode(chave.trim())
        .context("chave privada fora do formato Base64")?;
    Ed25519KeyPair::from_seed_unchecked(&semente)
        .map_err(|_| anyhow!("chave privada Ed25519 inválida"))
}

fn gravar_publica(chave: &Ed25519KeyPair) -> anyhow::Result<()> {
    let caminho = Path::new(PUBLICA);
    fs::create_dir_all(caminho.parent().expect("pasta da chave pública"))?;
    fs::write(
        caminho,
        format!("{}\n", STANDARD.encode(chave.public_key().as_ref())),
    )?;
    println!("Chave pública gravada em {}.", caminho.display());
    Ok(())
}

fn assinar(chave: &Ed25519KeyPair, pasta: &Path) -> anyhow::Result<()> {
    let mut assinados = 0;
    for entrada in fs::read_dir(pasta)? {
        let entrada = entrada?;
        if !entrada.file_type()?.is_file() {
            continue;
        }
        let Ok(nome) = entrada.file_name().into_string() else {
            continue;
        };
        if !artefato::nome_binario_valido(&nome) {
            continue;
        }
        let hash = artefato::hash_arquivo(&entrada.path())?;
        let assinatura = chave.sign(hash.as_ref());
        let mut arquivo = tempfile::NamedTempFile::new_in(pasta)?;
        writeln!(arquivo, "{}", STANDARD.encode(assinatura.as_ref()))?;
        arquivo.persist(pasta.join(format!("{nome}.sig")))?;
        assinados += 1;
    }
    ensure!(
        assinados > 0,
        "nenhum binário do agente em {}",
        pasta.display()
    );
    println!("{assinados} binário(s) assinado(s).");
    Ok(())
}
