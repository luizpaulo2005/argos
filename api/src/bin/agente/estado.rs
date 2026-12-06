use std::{
    env, fs, io,
    path::{Path, PathBuf},
};

use anyhow::{Context, ensure};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use tempfile::NamedTempFile;

use argos::endereco_servidor;

#[derive(Deserialize, Serialize)]
pub struct Config {
    pub servidor: String,
    pub token: String,
}

#[derive(Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Estado {
    pub versao: String,
    pub servidor: String,
    pub ultimo_envio: Option<DateTime<Utc>>,
    pub ultimo_erro: String,
    pub tentativa: Option<DateTime<Utc>>,
    pub parado: bool,
}

impl Estado {
    pub fn rodando(&self) -> bool {
        !self.parado && Self::recente(self.tentativa)
    }

    pub fn comunicando(&self) -> bool {
        self.rodando() && Self::recente(self.ultimo_envio)
    }

    fn recente(ultima: Option<DateTime<Utc>>) -> bool {
        ultima.is_some_and(|data| (Utc::now() - data).num_seconds() < 90)
    }

    pub fn situacao(&self) -> String {
        if !self.rodando() {
            return "agente parado".into();
        }
        if self.comunicando()
            && let Some(ultimo) = self.ultimo_envio
        {
            return format!(
                "enviando dados (último envio há {}s)",
                (Utc::now() - ultimo).num_seconds().max(0)
            );
        }
        if self.ultimo_erro.is_empty() {
            return "sem contato com o servidor".into();
        }
        format!("sem contato com o servidor: {}", self.ultimo_erro)
    }
}

pub struct Arquivos {
    pub executavel: PathBuf,
    config: PathBuf,
    status: PathBuf,
}

impl Arquivos {
    pub fn localizar() -> anyhow::Result<Self> {
        let executavel = env::current_exe()?;
        let config = executavel.with_file_name("argos-agente.json");
        let status = executavel.with_file_name("argos-status.json");
        Ok(Self {
            executavel,
            config,
            status,
        })
    }

    pub fn config(&self) -> anyhow::Result<Config> {
        let arquivo = fs::File::open(&self.config)
            .context("agente não instalado (rode: argos-agente instalar)")?;
        let mut config: Config =
            serde_json::from_reader(arquivo).context("configuração do agente inválida")?;
        config.servidor = endereco_servidor(&config.servidor)?;
        ensure!(
            !config.token.is_empty(),
            "a configuração do agente está sem token"
        );
        Ok(config)
    }

    pub fn tem_config(&self) -> bool {
        self.config.exists()
    }

    pub fn preparar_config(&self) -> anyhow::Result<NamedTempFile> {
        let arquivo = NamedTempFile::new_in(self.pasta())?;
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            let icacls = PathBuf::from(env::var_os("SystemRoot").context("SystemRoot ausente")?)
                .join("System32/icacls.exe");
            let resultado = std::process::Command::new(icacls)
                .arg(arquivo.path())
                .args([
                    "/inheritance:r",
                    "/grant:r",
                    "*S-1-5-18:(F)",
                    "*S-1-5-32-544:(F)",
                ])
                .creation_flags(0x0800_0000)
                .output()?;
            ensure!(
                resultado.status.success(),
                "falha ao proteger o arquivo de configuração do agente"
            );
        }
        Ok(arquivo)
    }

    pub fn salvar_config(
        &self,
        mut temporario: NamedTempFile,
        config: &Config,
    ) -> anyhow::Result<()> {
        serde_json::to_writer(&mut temporario, config)?;
        temporario.as_file().sync_all()?;
        temporario
            .persist(&self.config)
            .context("falha ao salvar configuração do agente")?;
        Ok(())
    }

    pub fn estado(&self) -> anyhow::Result<Estado> {
        Ok(serde_json::from_reader(fs::File::open(&self.status)?)?)
    }

    pub fn gravar_estado(&self, estado: &Estado) {
        if let Err(erro) = self.salvar_estado(estado) {
            eprintln!("Falha ao gravar estado: {erro:#}");
        }
    }

    fn salvar_estado(&self, estado: &Estado) -> anyhow::Result<()> {
        let mut temporario = NamedTempFile::new_in(self.pasta())?;
        serde_json::to_writer(&mut temporario, estado)?;
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            temporario
                .as_file()
                .set_permissions(fs::Permissions::from_mode(0o644))?;
        }
        temporario.persist(&self.status)?;
        Ok(())
    }

    pub fn remover_config(&self) -> io::Result<()> {
        remover(&self.config)
    }

    pub fn remover(&self) -> io::Result<()> {
        self.remover_config()?;
        remover(&self.status)
    }

    fn pasta(&self) -> &Path {
        self.executavel.parent().expect("executável com diretório")
    }
}

fn remover(caminho: &Path) -> io::Result<()> {
    match fs::remove_file(caminho) {
        Err(erro) if erro.kind() == io::ErrorKind::NotFound => Ok(()),
        resultado => resultado,
    }
}
