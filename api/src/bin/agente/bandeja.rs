#[cfg(any(windows, target_os = "macos"))]
mod desktop;

#[cfg(any(windows, target_os = "macos"))]
pub use desktop::{executar, registrar_inicio, remover_inicio};

#[cfg(target_os = "linux")]
pub fn executar() -> anyhow::Result<()> {
    anyhow::bail!("bandeja disponível no Windows e no macOS")
}

#[cfg(target_os = "linux")]
pub fn registrar_inicio(_: &std::path::Path) -> anyhow::Result<()> {
    Ok(())
}

#[cfg(target_os = "linux")]
pub fn remover_inicio() {}
