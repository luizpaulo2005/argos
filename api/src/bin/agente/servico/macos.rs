use std::{fs, path::Path, process::Command};

use anyhow::{Context, ensure};
use plist::{Dictionary, Value};

use super::NOME;

const PLIST: &str = "/Library/LaunchDaemons/argos-agente.plist";

pub fn executar() -> anyhow::Result<()> {
    super::rodar_terminal(true)
}

fn launchctl(args: &[&str]) -> anyhow::Result<()> {
    let saida = Command::new("/bin/launchctl").args(args).output()?;
    ensure!(
        saida.status.success(),
        "{}",
        String::from_utf8_lossy(&saida.stderr).trim()
    );
    Ok(())
}

pub fn verificar_instalacao() -> anyhow::Result<()> {
    ensure!(!Path::new(PLIST).exists(), "o serviço do Argos já existe");
    Ok(())
}

pub fn instalar(executavel: &Path) -> anyhow::Result<()> {
    use std::os::unix::fs::PermissionsExt;

    let caminho = executavel
        .to_str()
        .context("caminho do agente não está em UTF-8")?;
    let mut dados = Dictionary::new();
    dados.insert("Label".into(), Value::String(NOME.into()));
    dados.insert(
        "ProgramArguments".into(),
        Value::Array(vec![Value::String(caminho.into())]),
    );
    dados.insert("RunAtLoad".into(), Value::Boolean(true));
    dados.insert("KeepAlive".into(), Value::Boolean(true));
    let pasta = Path::new(PLIST).parent().context("pasta LaunchDaemons")?;
    let mut arquivo = tempfile::NamedTempFile::new_in(pasta)?;
    plist::to_writer_xml(&mut arquivo, &dados)?;
    arquivo
        .as_file()
        .set_permissions(fs::Permissions::from_mode(0o644))?;
    arquivo.persist_noclobber(PLIST)?;
    Ok(())
}

pub fn iniciar() -> anyhow::Result<()> {
    let servico = format!("system/{NOME}");
    if launchctl(&["print", &servico]).is_ok() {
        return launchctl(&["kickstart", &servico]);
    }
    launchctl(&["bootstrap", "system", PLIST])
}

pub fn parar() -> anyhow::Result<()> {
    launchctl(&["bootout", "system", PLIST])
}

pub fn reiniciar() -> anyhow::Result<()> {
    let servico = format!("system/{NOME}");
    if launchctl(&["print", &servico]).is_ok() {
        return launchctl(&["kickstart", "-k", &servico]);
    }
    iniciar()
}

pub fn desinstalar() -> anyhow::Result<()> {
    if launchctl(&["print", &format!("system/{NOME}")]).is_ok() {
        parar()?;
    }
    fs::remove_file(PLIST)?;
    Ok(())
}

pub fn usuario_console() -> Option<(String, String)> {
    let saida = Command::new("/usr/bin/stat")
        .args(["-f", "%u %Su", "/dev/console"])
        .output()
        .ok()?;
    if !saida.status.success() {
        return None;
    }
    let saida = String::from_utf8(saida.stdout).ok()?;
    let (uid, usuario) = saida.trim().split_once(' ')?;
    (usuario != "root" && !usuario.is_empty()).then(|| (uid.to_owned(), usuario.to_owned()))
}

pub fn avisar_usuario(aviso: &str) {
    let Some((uid, usuario)) = usuario_console() else {
        return;
    };
    let comando = format!(
        r#"display dialog {aviso:?} with title "Argos" buttons {{"OK"}} default button 1 with icon caution giving up after 60"#
    );
    if let Ok(mut filho) = Command::new("/bin/launchctl")
        .args([
            "asuser",
            &uid,
            "/usr/bin/sudo",
            "-u",
            &usuario,
            "/usr/bin/osascript",
            "-e",
            &comando,
        ])
        .spawn()
    {
        std::thread::spawn(move || {
            let _ = filho.wait();
        });
    }
}
