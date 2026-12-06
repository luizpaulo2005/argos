mod atualizacao;
mod bandeja;
mod coleta;
mod estado;
mod servico;

use std::{env, future::Future, path::Path, process::Stdio, time::Duration};

use anyhow::{Context, bail, ensure};
use argos::{
    endereco_servidor,
    protocolo::{Cadastro, RespostaCadastro, RespostaMetricas, TipoComando},
};
use reqwest::{Client, Response, redirect::Policy};
use tokio::{
    process::Command,
    time::{Instant, MissedTickBehavior},
};

use estado::{Arquivos, Config, Estado};

const VERSAO: &str = env!("CARGO_PKG_VERSION");
const COLETA: Duration = Duration::from_secs(30);
const INVENTARIO: Duration = Duration::from_secs(6 * 3600);
const ATUALIZACAO: Duration = Duration::from_secs(3600);

fn main() -> anyhow::Result<()> {
    let argumentos: Vec<String> = env::args().skip(1).collect();
    match argumentos.as_slice() {
        [acao] if acao == "versao" => println!("{VERSAO}"),
        [acao] if acao == "status" => {
            let atual = Arquivos::localizar()?
                .estado()
                .context("agente não instalado ou sem coleta")?;
            println!(
                "Argos Agente {}\nServidor:  {}\nSituação:  {}",
                atual.versao,
                atual.servidor,
                atual.situacao()
            );
        }
        [acao] if acao == "bandeja" => bandeja::executar()?,
        [acao] if acao == "parar" => servico::parar()?,
        [acao] if acao == "iniciar" => servico::iniciar()?,
        [acao] if acao == "desinstalar" => {
            servico::desinstalar()?;
            bandeja::remover_inicio();
            Arquivos::localizar()?.remover()?;
            println!("Agente desinstalado.");
        }
        [acao, endereco] if acao == "servidor" => runtime()?.block_on(trocar_servidor(endereco))?,
        [acao, flags @ ..] if acao == "instalar" => runtime()?.block_on(instalar(flags))?,
        [] => servico::executar()?,
        [acao] if matches!(acao.as_str(), "--help" | "-h") => ajuda(),
        _ => {
            ajuda();
            bail!("comando ou argumentos inválidos");
        }
    }
    Ok(())
}

fn ajuda() {
    println!(
        "argos-agente instalar --servidor <url> --token-cadastro <token>\n\
              argos-agente desinstalar | status | versao | bandeja | parar | iniciar\n\
              argos-agente servidor <url>"
    );
}

fn runtime() -> std::io::Result<tokio::runtime::Runtime> {
    tokio::runtime::Builder::new_multi_thread()
        .enable_all()
        .build()
}

fn cliente(timeout: Duration) -> reqwest::Result<Client> {
    Client::builder()
        .timeout(timeout)
        .redirect(Policy::none())
        .build()
}

async fn instalar(flags: &[String]) -> anyhow::Result<()> {
    atualizacao::chave()?;
    ensure!(
        flags.len() == 4,
        "uso: instalar --servidor <url> --token-cadastro <token>"
    );
    let mut servidor = None;
    let mut token = None;
    for par in flags.as_chunks::<2>().0 {
        match par[0].as_str() {
            "--servidor" if servidor.is_none() => servidor = Some(endereco_servidor(&par[1])?),
            "--token-cadastro" if token.is_none() && !par[1].is_empty() => {
                token = Some(par[1].clone())
            }
            _ => bail!("argumentos de instalação inválidos"),
        }
    }
    let servidor = servidor.context("informe --servidor")?;
    let token_cadastro = token.context("informe --token-cadastro")?;
    let arquivos = Arquivos::localizar()?;
    servico::verificar_instalacao()?;
    ensure!(
        !arquivos.tem_config(),
        "já existe uma configuração para o agente"
    );
    let temporario = arquivos.preparar_config()?;
    let cliente = cliente(Duration::from_secs(10))?;
    let cadastro = Cadastro {
        sistema: coleta::sistema(&servidor).await,
        token_cadastro,
    };
    let resposta = pedir(
        cliente
            .post(format!("{servidor}/agente/cadastro"))
            .json(&cadastro),
    )
    .await?;
    let RespostaCadastro { token } = resposta.json().await?;
    ensure!(!token.is_empty(), "o cadastro não retornou token");
    arquivos.salvar_config(temporario, &Config { servidor, token })?;
    if let Err(erro) = servico::instalar(&arquivos.executavel) {
        let _ = arquivos.remover_config();
        return Err(erro).context("falha ao registrar serviço do Argos");
    }
    servico::iniciar()
        .context("serviço instalado. Para tentar iniciar de novo, rode argos-agente iniciar")?;
    println!("Agente instalado e enviando métricas.");
    Ok(())
}

async fn trocar_servidor(endereco: &str) -> anyhow::Result<()> {
    let servidor = endereco_servidor(endereco)?;
    let arquivos = Arquivos::localizar()?;
    let mut config = arquivos.config()?;
    cliente(Duration::from_secs(10))?
        .get(format!("{servidor}/agente/download/teste"))
        .send()
        .await
        .context("o servidor não respondeu. Confira o endereço, a VPN e a CA do Caddy")?;
    config.servidor = servidor;
    arquivos.salvar_config(arquivos.preparar_config()?, &config)?;
    servico::reiniciar()?;
    println!("Servidor trocado e agente reiniciado.");
    Ok(())
}

async fn pedir(pedido: reqwest::RequestBuilder) -> anyhow::Result<Response> {
    let resposta = pedido.send().await?;
    let status = resposta.status();
    if !status.is_success() {
        let mut resposta = resposta;
        let dados = resposta.chunk().await?.unwrap_or_default();
        bail!(
            "API respondeu {status}: {}",
            String::from_utf8_lossy(&dados[..dados.len().min(1024)])
        );
    }
    Ok(resposta)
}

enum Saida {
    Parar,
    Reiniciar,
}

async fn executar(parada: impl Future<Output = ()>, em_servico: bool) -> anyhow::Result<Saida> {
    let arquivos = Arquivos::localizar()?;
    let config = arquivos.config()?;
    let chave = atualizacao::chave()?;
    atualizacao::limpar_antigo(&arquivos.executavel);
    if em_servico && let Err(erro) = bandeja::registrar_inicio(&arquivos.executavel) {
        eprintln!("Falha ao registrar bandeja: {erro:#}");
    }

    let mut estado = Estado {
        versao: VERSAO.into(),
        servidor: config.servidor.clone(),
        ..Estado::default()
    };
    let mut parada = std::pin::pin!(parada);
    let resultado = tokio::select! {
        biased;
        _ = &mut parada => Ok(Saida::Parar),
        resultado = coletar(&config, &arquivos, &mut estado, &chave) => resultado,
    };
    if matches!(resultado, Ok(Saida::Parar)) {
        estado.parado = true;
        arquivos.gravar_estado(&estado);
    }
    resultado
}

async fn coletar(
    config: &Config,
    arquivos: &Arquivos,
    estado: &mut Estado,
    chave: &[u8; 32],
) -> anyhow::Result<Saida> {
    let cliente = cliente(Duration::from_secs(10))?;
    let download = atualizacao::Download::novo()?;
    let mut coletor = coleta::Coletor::novo()?;
    let mut relogio = tokio::time::interval(COLETA);
    relogio.set_missed_tick_behavior(MissedTickBehavior::Skip);
    let mut inventario = Instant::now();
    let mut atualizacao = Instant::now();
    loop {
        relogio.tick().await;
        let resultado = enviar(&cliente, &mut coletor, config).await;
        estado.tentativa = Some(chrono::Utc::now());
        match &resultado {
            Ok(_) => {
                estado.ultimo_envio = estado.tentativa;
                estado.ultimo_erro.clear();
            }
            Err(erro) => {
                estado.ultimo_erro = erro.to_string();
                eprintln!("Falha ao enviar coleta: {erro:#}");
            }
        }
        arquivos.gravar_estado(estado);

        if let Ok(RespostaMetricas {
            comando: Some(comando),
        }) = resultado
        {
            match comando.tipo {
                TipoComando::Atualizar => atualizacao = Instant::now(),
                TipoComando::ReiniciarAgente => return Ok(Saida::Reiniciar),
                tipo => {
                    if let Err(erro) = servico::energia(tipo).await {
                        eprintln!("Falha na ação de energia: {erro:#}");
                    }
                }
            }
        }
        if Instant::now() >= inventario {
            let dados = coleta::inventario().await;
            let pedido = cliente
                .post(format!("{}/agente/inventario", config.servidor))
                .bearer_auth(&config.token)
                .json(&dados);
            match pedir(pedido).await {
                Ok(_) => inventario = Instant::now() + INVENTARIO,
                Err(erro) => eprintln!("Falha ao enviar inventário: {erro:#}"),
            }
        }
        if Instant::now() >= atualizacao {
            atualizacao = Instant::now() + ATUALIZACAO;
            match download
                .atualizar(&config.servidor, &arquivos.executavel, chave)
                .await
            {
                Ok(true) => return Ok(Saida::Reiniciar),
                Ok(false) => (),
                Err(erro) => eprintln!("Falha ao atualizar o agente: {erro:#}"),
            }
        }
    }
}

async fn enviar(
    cliente: &Client,
    coletor: &mut coleta::Coletor,
    config: &Config,
) -> anyhow::Result<RespostaMetricas> {
    let amostra = coletor.coletar(&config.servidor).await;
    let pedido = cliente
        .post(format!("{}/agente/metricas", config.servidor))
        .bearer_auth(&config.token)
        .json(&amostra);
    let resposta = pedir(pedido).await?;
    if resposta.status() == reqwest::StatusCode::NO_CONTENT {
        return Ok(RespostaMetricas::default());
    }
    Ok(resposta.json().await?)
}

async fn capturar(
    executavel: impl AsRef<Path>,
    argumentos: &[&str],
    timeout: Duration,
) -> anyhow::Result<Vec<u8>> {
    let mut comando = Command::new(executavel.as_ref());
    comando
        .args(argumentos)
        .stdin(Stdio::null())
        .kill_on_drop(true);
    #[cfg(windows)]
    comando.creation_flags(0x0800_0000);
    let saida = tokio::time::timeout(timeout, comando.output()).await??;
    ensure!(
        saida.status.success(),
        "{}: {}",
        saida.status,
        String::from_utf8_lossy(&saida.stderr).trim()
    );
    Ok(saida.stdout)
}
