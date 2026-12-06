use std::{
    ffi::{OsStr, OsString},
    path::Path,
    thread,
    time::{Duration, Instant},
};

use anyhow::{Context, ensure};
use windows_service::{
    define_windows_service,
    service::{
        Service, ServiceAccess, ServiceAction, ServiceActionType, ServiceControl,
        ServiceControlAccept, ServiceErrorControl, ServiceExitCode, ServiceFailureActions,
        ServiceFailureResetPeriod, ServiceInfo, ServiceStartType, ServiceState, ServiceStatus,
        ServiceType,
    },
    service_control_handler::{self, ServiceControlHandlerResult},
    service_dispatcher,
    service_manager::{ServiceManager, ServiceManagerAccess},
};

use super::{DESCRICAO, NOME};

define_windows_service!(entrada, entry);

pub fn executar() -> anyhow::Result<()> {
    match service_dispatcher::start(NOME, entrada) {
        Ok(()) => Ok(()),
        Err(windows_service::Error::Winapi(erro)) if erro.raw_os_error() == Some(1063) => {
            super::rodar_terminal(false)
        }
        Err(erro) => Err(erro.into()),
    }
}

fn entry(_: Vec<OsString>) {
    if let Err(erro) = rodar() {
        eprintln!("Falha no serviço Argos: {erro:#}");
    }
}

fn rodar() -> anyhow::Result<()> {
    let (parar, mut parada) = tokio::sync::mpsc::unbounded_channel();
    let controle = service_control_handler::register(NOME, move |evento| match evento {
        ServiceControl::Stop | ServiceControl::Shutdown => {
            let _ = parar.send(());
            ServiceControlHandlerResult::NoError
        }
        ServiceControl::Interrogate => ServiceControlHandlerResult::NoError,
        _ => ServiceControlHandlerResult::NotImplemented,
    })?;
    let estado = |current_state, controls_accepted, codigo| ServiceStatus {
        service_type: ServiceType::OWN_PROCESS,
        current_state,
        controls_accepted,
        exit_code: ServiceExitCode::Win32(codigo),
        checkpoint: 0,
        wait_hint: Duration::ZERO,
        process_id: None,
    };
    controle.set_service_status(estado(
        ServiceState::Running,
        ServiceControlAccept::STOP | ServiceControlAccept::SHUTDOWN,
        0,
    ))?;
    let resultado = crate::runtime()?.block_on(crate::executar(
        async {
            let _ = parada.recv().await;
        },
        true,
    ));
    if matches!(resultado, Ok(crate::Saida::Reiniciar)) {
        // O SCM reinicia inclusive instalações existentes que só configuraram recuperação de crash.
        std::process::exit(1);
    }
    controle.set_service_status(estado(
        ServiceState::Stopped,
        ServiceControlAccept::empty(),
        if resultado.is_ok() { 0 } else { 1 },
    ))?;
    resultado.map(|_| ())
}

fn abrir(acesso: ServiceAccess) -> anyhow::Result<Service> {
    let manager = ServiceManager::local_computer(None::<&str>, ServiceManagerAccess::CONNECT)?;
    Ok(manager.open_service(NOME, acesso | ServiceAccess::QUERY_STATUS)?)
}

pub fn verificar_instalacao() -> anyhow::Result<()> {
    let manager = ServiceManager::local_computer(
        None::<&str>,
        ServiceManagerAccess::CONNECT | ServiceManagerAccess::CREATE_SERVICE,
    )
    .context("abra o PowerShell como administrador")?;
    match manager.open_service(NOME, ServiceAccess::QUERY_STATUS) {
        Err(windows_service::Error::Winapi(erro)) if erro.raw_os_error() == Some(1060) => Ok(()),
        Err(erro) => Err(erro.into()),
        Ok(_) => anyhow::bail!("o serviço do Argos já existe"),
    }
}

pub fn instalar(executavel: &Path) -> anyhow::Result<()> {
    let manager =
        ServiceManager::local_computer(None::<&str>, ServiceManagerAccess::CREATE_SERVICE)?;
    let info = ServiceInfo {
        name: NOME.into(),
        display_name: "Argos Agente".into(),
        service_type: ServiceType::OWN_PROCESS,
        start_type: ServiceStartType::AutoStart,
        error_control: ServiceErrorControl::Normal,
        executable_path: executavel.to_path_buf(),
        launch_arguments: vec![],
        dependencies: vec![],
        account_name: None,
        account_password: None,
    };
    let service = manager.create_service(
        &info,
        ServiceAccess::CHANGE_CONFIG
            | ServiceAccess::START
            | ServiceAccess::QUERY_STATUS
            | ServiceAccess::DELETE,
    )?;
    let resultado = service.set_description(DESCRICAO).and_then(|_| {
        service.update_failure_actions(ServiceFailureActions {
            reset_period: ServiceFailureResetPeriod::After(Duration::from_secs(24 * 3600)),
            reboot_msg: None,
            command: None,
            actions: Some(vec![ServiceAction {
                action_type: ServiceActionType::Restart,
                delay: Duration::from_secs(5),
            }]),
        })
    });
    if let Err(erro) = resultado {
        let _ = service.delete();
        return Err(erro.into());
    }
    Ok(())
}

fn aguardar(
    service: &Service,
    esperado: ServiceState,
    pendente: ServiceState,
) -> anyhow::Result<()> {
    let limite = Instant::now() + Duration::from_secs(30);
    loop {
        let estado = service.query_status()?.current_state;
        if estado == esperado {
            return Ok(());
        }
        ensure!(
            estado == pendente && Instant::now() < limite,
            "serviço do Argos em estado {estado:?}"
        );
        thread::sleep(Duration::from_millis(200));
    }
}

pub fn iniciar() -> anyhow::Result<()> {
    let service = abrir(ServiceAccess::START)?;
    match service.query_status()?.current_state {
        ServiceState::Running => return Ok(()),
        ServiceState::StartPending => (),
        _ => service.start::<&OsStr>(&[])?,
    }
    aguardar(&service, ServiceState::Running, ServiceState::StartPending)
}

pub fn parar() -> anyhow::Result<()> {
    let service = abrir(ServiceAccess::STOP)?;
    match service.query_status()?.current_state {
        ServiceState::Stopped => return Ok(()),
        ServiceState::StopPending => (),
        _ => {
            service.stop()?;
        }
    }
    aguardar(&service, ServiceState::Stopped, ServiceState::StopPending)
}

pub fn reiniciar() -> anyhow::Result<()> {
    parar()?;
    iniciar()
}

pub fn desinstalar() -> anyhow::Result<()> {
    parar()?;
    abrir(ServiceAccess::DELETE)?.delete()?;
    Ok(())
}
