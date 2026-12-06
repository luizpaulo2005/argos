use std::{fs, path::Path, process::Command};

use anyhow::{Context, ensure};

use super::{DESCRICAO, NOME};

const UNIDADE: &str = "/etc/systemd/system/argos-agente.service";

pub fn executar() -> anyhow::Result<()> {
    super::rodar_terminal(true)
}

fn systemctl(args: &[&str]) -> anyhow::Result<()> {
    let resultado = Command::new("systemctl")
        .args(args)
        .output()
        .context("systemctl do Argos")?;
    ensure!(
        resultado.status.success(),
        "{}",
        String::from_utf8_lossy(&resultado.stderr).trim()
    );
    Ok(())
}

pub fn verificar_instalacao() -> anyhow::Result<()> {
    ensure!(
        Path::new("/run/systemd/system").is_dir(),
        "a instalação do Argos no Linux requer systemd"
    );
    ensure!(!Path::new(UNIDADE).exists(), "o serviço do Argos já existe");
    Ok(())
}

pub fn instalar(executavel: &Path) -> anyhow::Result<()> {
    use std::{io::Write, os::unix::fs::PermissionsExt};

    let exec = executavel
        .to_str()
        .context("caminho do executável não está em UTF-8")?;
    ensure!(
        !exec.contains(['\r', '\n']),
        "caminho do executável inválido"
    );
    let exec = exec
        .replace('\\', "\\\\")
        .replace('"', "\\\"")
        .replace('%', "%%")
        .replace('$', "$$");
    let mut arquivo =
        tempfile::NamedTempFile::new_in(Path::new(UNIDADE).parent().expect("diretório systemd"))?;
    arquivo
        .as_file()
        .set_permissions(fs::Permissions::from_mode(0o644))?;
    writeln!(
        arquivo,
        "[Unit]\nDescription={DESCRICAO}\nAfter=network-online.target\n\n[Service]\nExecStart=\"{exec}\"\nRestart=on-failure\nRestartSec=5\n\n[Install]\nWantedBy=multi-user.target"
    )?;
    arquivo.persist_noclobber(UNIDADE)?;
    if let Err(erro) = systemctl(&["daemon-reload"]).and_then(|_| systemctl(&["enable", NOME])) {
        let _ = fs::remove_file(UNIDADE);
        let _ = systemctl(&["daemon-reload"]);
        return Err(erro);
    }
    Ok(())
}

pub fn iniciar() -> anyhow::Result<()> {
    systemctl(&["start", NOME])
}
pub fn parar() -> anyhow::Result<()> {
    systemctl(&["stop", NOME])
}
pub fn reiniciar() -> anyhow::Result<()> {
    systemctl(&["restart", NOME])
}

pub fn desinstalar() -> anyhow::Result<()> {
    systemctl(&["disable", "--now", NOME])?;
    fs::remove_file(UNIDADE)?;
    systemctl(&["daemon-reload"])
}
