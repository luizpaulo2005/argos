use std::{
    fs::File,
    io::{self, Read},
    path::Path,
};

use ring::digest::{self, SHA256};

pub fn nome_binario_valido(nome: &str) -> bool {
    let Some(plataforma) = nome.strip_prefix("argos-agente-") else {
        return false;
    };
    let Some((sistema, arquitetura)) = plataforma.split_once('-') else {
        return false;
    };
    matches!(sistema, "linux" | "darwin" | "windows")
        && matches!(arquitetura, "amd64" | "arm64" | "amd64.exe" | "arm64.exe")
}

pub fn hash_arquivo(caminho: &Path) -> io::Result<digest::Digest> {
    let mut arquivo = File::open(caminho)?;
    let mut hash = digest::Context::new(&SHA256);
    let mut bloco = [0; 64 * 1024];
    loop {
        let lidos = arquivo.read(&mut bloco)?;
        if lidos == 0 {
            return Ok(hash.finish());
        }
        hash.update(&bloco[..lidos]);
    }
}

pub fn etag(hash: digest::Digest) -> String {
    format!("\"{}\"", hex::encode(hash.as_ref()))
}
