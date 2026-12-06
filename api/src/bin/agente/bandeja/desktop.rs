use std::{
    path::Path,
    process::Command,
    time::{Duration, Instant},
};

use anyhow::{Context, ensure};
use tao::{
    event::{Event, StartCause},
    event_loop::{ControlFlow, EventLoopBuilder},
};
use tray_icon::{
    Icon, TrayIcon, TrayIconBuilder,
    menu::{Menu, MenuEvent, MenuItem, PredefinedMenuItem},
};

use crate::{VERSAO, estado::Arquivos};

pub fn executar() -> anyhow::Result<()> {
    #[cfg(windows)]
    // A bandeja usa a mesma aplicação de console que fornece os comandos locais.
    unsafe {
        windows_sys::Win32::System::Console::FreeConsole()
    };

    let arquivos = Arquivos::localizar()?;
    let loop_eventos = EventLoopBuilder::<MenuEvent>::with_user_event().build();
    let proxy = loop_eventos.create_proxy();
    MenuEvent::set_event_handler(Some(move |evento| {
        let _ = proxy.send_event(evento);
    }));
    let titulo = MenuItem::new(format!("Argos Agente {VERSAO}"), false, None);
    let situacao = MenuItem::new("Agente não instalado ou sem coleta", false, None);
    let servidor = MenuItem::new("Servidor", false, None);
    let trocar = MenuItem::new("Trocar servidor…", false, None);
    let rodar = MenuItem::new("Parar agente", true, None);
    let sair = MenuItem::new("Fechar ícone", true, None);
    let menu = Menu::new();
    menu.append_items(&[
        &titulo,
        &situacao,
        &servidor,
        &PredefinedMenuItem::separator(),
        &trocar,
        &rodar,
        &PredefinedMenuItem::separator(),
        &sair,
    ])?;
    let mut menu = Some(menu);
    let mut icone: Option<TrayIcon> = None;

    loop_eventos.run(move |evento, _, controle| match evento {
        Event::NewEvents(StartCause::Init) => {
            if let Some(menu) = menu.take() {
                icone = TrayIconBuilder::new()
                    .with_menu(Box::new(menu))
                    .with_tooltip("Argos Agente")
                    .with_icon(olho(false))
                    .build()
                    .ok();
            }
            if icone.is_none() {
                *controle = ControlFlow::Exit;
                return;
            }
            *controle = ControlFlow::WaitUntil(Instant::now());
        }
        Event::NewEvents(StartCause::ResumeTimeReached { .. }) => {
            if let Ok(atual) = arquivos.estado() {
                let executavel = caminho_atual(&arquivos.executavel);
                if !atual.versao.is_empty()
                    && atual.versao != VERSAO
                    && Command::new(&executavel).arg("bandeja").spawn().is_ok()
                {
                    *controle = ControlFlow::Exit;
                    return;
                }

                if let Some(icone) = &icone {
                    let _ = icone.set_icon(Some(olho(atual.comunicando())));
                    let _ = icone
                        .set_tooltip(Some(format!("Argos Agente: {}", limite(&atual.situacao()))));
                }
                situacao.set_text(limite(&atual.situacao()));
                servidor.set_text(format!("Servidor: {}", atual.servidor));
                trocar.set_enabled(true);
                rodar.set_text(if atual.rodando() {
                    "Parar agente"
                } else {
                    "Iniciar agente"
                });
            }
            *controle = ControlFlow::WaitUntil(Instant::now() + Duration::from_secs(5));
        }
        Event::UserEvent(evento) if evento.id == *sair.id() => {
            *controle = ControlFlow::Exit;
        }
        Event::UserEvent(evento) if evento.id == *trocar.id() || evento.id == *rodar.id() => {
            let atual = arquivos.estado().ok();
            let caminho = caminho_atual(&arquivos.executavel);
            let mudanca = evento.id == *trocar.id();
            std::thread::spawn(move || {
                let resultado = if mudanca {
                    let anterior = atual.as_ref().map_or("", |atual| atual.servidor.as_str());
                    let Some(endereco) = pedir_endereco(anterior) else {
                        return;
                    };
                    if endereco == anterior {
                        return;
                    }
                    argos::endereco_servidor(&endereco)
                        .and_then(|url| executar_elevado(&caminho, &["servidor", &url]))
                } else {
                    let acao = if atual.is_some_and(|estado| estado.rodando()) {
                        "parar"
                    } else {
                        "iniciar"
                    };
                    executar_elevado(&caminho, &[acao])
                };
                if let Err(erro) = resultado {
                    mostrar(&erro.to_string());
                }
            });
        }
        _ => (),
    });
}

fn caminho_atual(caminho: &Path) -> std::path::PathBuf {
    caminho.with_file_name(caminho.file_name().map_or(String::new(), |nome| {
        let nome = nome.to_string_lossy();
        nome.strip_suffix(".antigo").unwrap_or(&nome).to_owned()
    }))
}

fn limite(texto: &str) -> String {
    if texto.chars().count() <= 60 {
        return texto.to_owned();
    }
    texto.chars().take(59).chain(std::iter::once('…')).collect()
}

fn olho(comunicando: bool) -> Icon {
    let cor = if comunicando {
        [22, 163, 74, 255]
    } else {
        [220, 38, 38, 255]
    };
    let mut rgba = vec![0; 32 * 32 * 4];
    for (i, pixel) in rgba.as_chunks_mut::<4>().0.iter_mut().enumerate() {
        let x = (i % 32) as f64 - 15.5;
        let y = (i / 32) as f64 - 15.5;
        let d = x.hypot(y);
        if (11.0..=15.0).contains(&d) || d <= 6.0 {
            *pixel = cor;
        }
    }
    Icon::from_rgba(rgba, 32, 32).expect("ícone RGBA de 32×32")
}

#[cfg(windows)]
const REGISTRO: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
#[cfg(windows)]
const ENTRADA: &str = "ArgosAgente";

#[cfg(windows)]
pub fn registrar_inicio(executavel: &Path) -> anyhow::Result<()> {
    let (chave, _) =
        winreg::RegKey::predef(winreg::enums::HKEY_LOCAL_MACHINE).create_subkey(REGISTRO)?;
    chave.set_value(ENTRADA, &format!("\"{}\" bandeja", executavel.display()))?;
    Ok(())
}

#[cfg(windows)]
pub fn remover_inicio() {
    if let Ok(chave) = winreg::RegKey::predef(winreg::enums::HKEY_LOCAL_MACHINE)
        .open_subkey_with_flags(REGISTRO, winreg::enums::KEY_SET_VALUE)
    {
        let _ = chave.delete_value(ENTRADA);
    }
}

#[cfg(windows)]
fn ps(script: &str) -> Command {
    use std::os::windows::process::CommandExt;
    let sistema = std::env::var_os("SystemRoot").unwrap_or_else(|| r"C:\Windows".into());
    let mut cmd =
        Command::new(Path::new(&sistema).join("System32/WindowsPowerShell/v1.0/powershell.exe"));
    cmd.args(["-NoProfile", "-NonInteractive", "-Command", script])
        .creation_flags(0x0800_0000);
    cmd
}

#[cfg(windows)]
fn aspas(texto: &str) -> String {
    format!("'{}'", texto.replace('\'', "''"))
}

#[cfg(windows)]
fn pedir_endereco(anterior: &str) -> Option<String> {
    let saida = ps(&format!("Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.Interaction]::InputBox('Novo endereço do servidor:', 'Argos', {})", aspas(anterior))).output().ok()?;
    let texto = String::from_utf8_lossy(&saida.stdout).trim().to_owned();
    (saida.status.success() && !texto.is_empty()).then_some(texto)
}

#[cfg(windows)]
fn mostrar(texto: &str) {
    let _ = ps(&format!("Add-Type -AssemblyName PresentationFramework; [System.Windows.MessageBox]::Show({}, 'Argos') | Out-Null", aspas(texto))).output();
}

#[cfg(windows)]
fn executar_elevado(executavel: &Path, args: &[&str]) -> anyhow::Result<()> {
    let args = args
        .iter()
        .map(|arg| aspas(arg))
        .collect::<Vec<_>>()
        .join(",");
    let executavel = aspas(executavel.to_str().context("caminho do agente inválido")?);
    let saida = ps(&format!("$ErrorActionPreference='Stop'; $p=Start-Process -FilePath {executavel} -ArgumentList {args} -Verb RunAs -WindowStyle Hidden -Wait -PassThru; exit $p.ExitCode")).output()?;
    ensure!(
        saida.status.success(),
        "Não foi possível aplicar a alteração. Verifique as permissões e o endereço do servidor."
    );
    Ok(())
}

#[cfg(target_os = "macos")]
const PLIST: &str = "/Library/LaunchAgents/com.argos.bandeja.plist";

#[cfg(target_os = "macos")]
pub fn registrar_inicio(executavel: &Path) -> anyhow::Result<()> {
    use plist::{Dictionary, Value};
    use std::{fs, os::unix::fs::PermissionsExt};
    let executavel = executavel.to_str().context("caminho do agente inválido")?;
    let mut dados = Dictionary::new();
    dados.insert("Label".into(), Value::String("com.argos.bandeja".into()));
    dados.insert(
        "ProgramArguments".into(),
        Value::Array(vec![
            Value::String(executavel.into()),
            Value::String("bandeja".into()),
        ]),
    );
    dados.insert("RunAtLoad".into(), Value::Boolean(true));
    dados.insert("ProcessType".into(), Value::String("Interactive".into()));
    let mut conteudo = Vec::new();
    plist::to_writer_xml(&mut conteudo, &dados)?;
    if fs::read(PLIST).ok().as_deref() != Some(&conteudo) {
        use std::io::Write;
        let mut arquivo = tempfile::NamedTempFile::new_in("/Library/LaunchAgents")?;
        arquivo.write_all(&conteudo)?;
        arquivo
            .as_file()
            .set_permissions(fs::Permissions::from_mode(0o644))?;
        arquivo.persist(PLIST)?;
    }
    if let Some((uid, _)) = crate::servico::usuario_console() {
        let dominio = format!("gui/{uid}");
        let _ = Command::new("/bin/launchctl")
            .args(["bootstrap", &dominio, PLIST])
            .output();
        let _ = Command::new("/bin/launchctl")
            .args(["kickstart", &format!("{dominio}/com.argos.bandeja")])
            .output();
    }
    Ok(())
}

#[cfg(target_os = "macos")]
pub fn remover_inicio() {
    if let Some((uid, _)) = crate::servico::usuario_console() {
        let _ = Command::new("/bin/launchctl")
            .args(["bootout", &format!("gui/{uid}"), PLIST])
            .output();
    }
    let _ = std::fs::remove_file(PLIST);
}

#[cfg(target_os = "macos")]
fn osascript(script: &str) -> anyhow::Result<String> {
    let saida = Command::new("/usr/bin/osascript")
        .args(["-e", script])
        .output()?;
    ensure!(
        saida.status.success(),
        "Não foi possível concluir a ação no macOS."
    );
    Ok(String::from_utf8_lossy(&saida.stdout).trim().to_owned())
}

#[cfg(target_os = "macos")]
fn pedir_endereco(anterior: &str) -> Option<String> {
    osascript(&format!(r#"text returned of (display dialog "Novo endereço do servidor:" default answer {anterior:?} with title "Argos")"#))
        .ok().filter(|endereco| !endereco.is_empty())
}

#[cfg(target_os = "macos")]
fn mostrar(texto: &str) {
    let _ = osascript(&format!(
        r#"display dialog {texto:?} buttons {{"OK"}} with title "Argos""#
    ));
}

#[cfg(target_os = "macos")]
fn executar_elevado(executavel: &Path, args: &[&str]) -> anyhow::Result<()> {
    let executavel = executavel.to_str().context("caminho do agente inválido")?;
    let linha = std::iter::once(executavel)
        .chain(args.iter().copied())
        .map(|arg| format!("quoted form of {arg:?}"))
        .collect::<Vec<_>>()
        .join(r#" & " " & "#);
    osascript(&format!(
        "do shell script ({linha}) with administrator privileges"
    ))?;
    Ok(())
}
