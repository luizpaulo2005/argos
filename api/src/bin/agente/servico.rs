#[cfg(target_os = "linux")]
#[path = "servico/linux.rs"]
mod plataforma;
#[cfg(target_os = "macos")]
#[path = "servico/macos.rs"]
mod plataforma;
#[cfg(windows)]
#[path = "servico/windows.rs"]
mod plataforma;

use std::{env, time::Duration};

use argos::protocolo::TipoComando;

pub use plataforma::{
    desinstalar, executar, iniciar, instalar, parar, reiniciar, verificar_instalacao,
};

const NOME: &str = "argos-agente";
#[cfg(not(target_os = "macos"))]
const DESCRICAO: &str = "Envia saúde e uso de recursos deste dispositivo para o Argos";

fn rodar_terminal(em_servico: bool) -> anyhow::Result<()> {
    let executavel = env::current_exe()?;
    let saida = super::runtime()?.block_on(super::executar(
        async {
            #[cfg(unix)]
            if let Ok(mut termino) =
                tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
            {
                tokio::select! { _ = tokio::signal::ctrl_c() => (), _ = termino.recv() => () }
                return;
            }
            let _ = tokio::signal::ctrl_c().await;
        },
        em_servico,
    ))?;
    if matches!(saida, super::Saida::Reiniciar) {
        #[cfg(unix)]
        super::atualizacao::reiniciar(&executavel)?;
        #[cfg(windows)]
        std::process::Command::new(executavel).spawn()?;
    }
    Ok(())
}

pub async fn energia(tipo: TipoComando) -> anyhow::Result<()> {
    use TipoComando::{Desligar, Reiniciar};

    let acao = match tipo {
        Desligar => "o desligamento",
        Reiniciar => "a reinicialização",
        _ => anyhow::bail!("ação de energia inválida"),
    };
    let aviso = format!(
        "Argos: o administrador solicitou {acao} deste computador em 1 minuto. Salve seu trabalho."
    );
    #[cfg(windows)]
    {
        let opcao = if tipo == Reiniciar { "/r" } else { "/s" };
        let caminho = std::path::PathBuf::from(
            env::var_os("SystemRoot").unwrap_or_else(|| r"C:\Windows".into()),
        )
        .join("System32/shutdown.exe");
        super::capturar(
            caminho,
            &[opcao, "/t", "60", "/c", &aviso],
            Duration::from_secs(10),
        )
        .await?;
    }
    #[cfg(unix)]
    {
        #[cfg(target_os = "macos")]
        plataforma::avisar_usuario(&aviso);
        let opcao = if tipo == Reiniciar { "-r" } else { "-h" };
        super::capturar(
            "/sbin/shutdown",
            &[opcao, "+1", &aviso],
            Duration::from_secs(10),
        )
        .await?;
    }
    Ok(())
}

#[cfg(target_os = "macos")]
pub use plataforma::usuario_console;
