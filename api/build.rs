use std::{env, fs, path::Path};

use base64::{Engine, engine::general_purpose::STANDARD};

fn main() -> std::io::Result<()> {
    let saida = env::var_os("OUT_DIR").expect("Cargo define OUT_DIR");
    let saida = Path::new(&saida);

    if env::var_os("CARGO_FEATURE_SERVIDOR").is_some() {
        let consultas = Path::new("src/db/queries");
        println!("cargo:rerun-if-changed={}", consultas.display());
        let mut codigo = String::new();
        for caminho in arquivos_sql(consultas)? {
            let sql = fs::read_to_string(caminho)?;
            for consulta in sql.split("-- name: ").skip(1) {
                let (cabecalho, corpo) = consulta.split_once('\n').expect("consulta sem SQL");
                let nome = cabecalho
                    .split_whitespace()
                    .next()
                    .expect("consulta sem nome");
                let nome = nome
                    .chars()
                    .enumerate()
                    .fold(String::new(), |mut nome, (i, c)| {
                        if i > 0 && c.is_ascii_uppercase() {
                            nome.push('_');
                        }
                        nome.push(c.to_ascii_uppercase());
                        nome
                    });
                let mut sql = String::new();
                for linha in corpo.lines() {
                    if let Some(final_sql) = linha.trim_end().strip_suffix(';')
                        && !linha.trim_start().starts_with("--")
                    {
                        sql.push_str(final_sql);
                        break;
                    }
                    sql.push_str(linha);
                    sql.push('\n');
                }
                if cabecalho.trim_end().ends_with("-json") {
                    sql = format!("SELECT to_jsonb(linha) FROM ({}\n) AS linha", sql.trim());
                }
                codigo.push_str(&format!("pub const {nome}: &str = {:?};\n", sql.trim()));
            }
        }
        fs::write(saida.join("queries.rs"), codigo)?;

        let migracoes = Path::new("src/db/migrations");
        println!("cargo:rerun-if-changed={}", migracoes.display());
        let mut codigo = String::from("const MIGRACOES: &[(i64, &str)] = &[\n");
        for caminho in arquivos_sql(migracoes)? {
            let nome = caminho
                .file_name()
                .and_then(|n| n.to_str())
                .expect("nome SQL em UTF-8");
            let versao: i64 = nome
                .split('_')
                .next()
                .unwrap()
                .parse()
                .expect("versão da migration");
            let sql = fs::read_to_string(&caminho)?;
            let (_, sql) = sql
                .split_once("-- +goose Up")
                .expect("migration sem seção Up");
            let up = sql
                .split_once("-- +goose Down")
                .expect("migration sem seção Down")
                .0;
            codigo.push_str(&format!("({versao}, {up:?}),\n"));
        }
        codigo.push_str("];\n");
        fs::write(saida.join("migrations.rs"), codigo)?;
    }

    if env::var_os("CARGO_FEATURE_AGENTE").is_some() {
        let publica = Path::new("cmd/agente/assinatura.pub");
        println!("cargo:rerun-if-changed={}", publica.display());
        let codigo = match fs::read_to_string(publica) {
            Ok(chave) => {
                let chave = chave.trim();
                if STANDARD
                    .decode(chave)
                    .ok()
                    .is_none_or(|valor| valor.len() != 32)
                {
                    return Err(std::io::Error::new(
                        std::io::ErrorKind::InvalidData,
                        "assinatura.pub deve conter uma chave Ed25519 em Base64",
                    ));
                }
                format!("Some({chave:?})")
            }
            Err(erro)
                if erro.kind() == std::io::ErrorKind::NotFound
                    && env::var_os("CARGO_FEATURE_DISTRIBUICAO").is_none() =>
            {
                "None".into()
            }
            Err(erro) => return Err(erro),
        };
        fs::write(saida.join("chave-publica.rs"), codigo)?;
    }
    Ok(())
}

fn arquivos_sql(pasta: &Path) -> std::io::Result<Vec<std::path::PathBuf>> {
    let mut caminhos = fs::read_dir(pasta)?
        .map(|entrada| entrada.map(|entrada| entrada.path()))
        .collect::<std::io::Result<Vec<_>>>()?;
    caminhos.retain(|caminho| caminho.extension().is_some_and(|ext| ext == "sql"));
    caminhos.sort();
    Ok(caminhos)
}
