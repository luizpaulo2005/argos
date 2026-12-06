# Argos

Monitoramento self-hosted dos computadores de uma rede interna. Um agente leve
roda como serviço em cada máquina e envia saúde e uso de recursos para uma API;
um painel web mostra tudo em tempo real.

> [!WARNING]
> **Não exponha o Argos na internet.** Rode apenas na intranet ou atrás de uma
> VPN (Tailscale, WireGuard etc.). O painel desliga, reinicia e atualiza
> máquinas, e o agente roda como root/SYSTEM: quem alcançar a API ou o painel
> tem uma porta para todo o parque. As proteções existentes (2FA para
> administradores, binários assinados, token de cadastro que expira) reduzem o
> risco, mas não substituem o isolamento de rede.

## Funcionalidades

- Métricas a cada 30 s: CPU, memória, swap, rede, discos, temperaturas e bateria
- Inventário de hardware: processador, memórias, discos, monitores, placas de rede
- Alertas (offline, CPU, memória, disco, temperatura) no painel e no Telegram
- Comandos remotos: desligar, reiniciar, atualizar e reiniciar o agente
- Atualização automática do agente, com binários assinados (ed25519)
- Dispositivos pessoais: sem desligar/reiniciar pelo painel e sem alerta de offline
- Papéis (administrador e leitor) e verificação em duas etapas obrigatória para administradores
- Histórico de eventos (cadastros, remoções, comandos, atualizações)

## Arquitetura

| Parte  | Pasta            | Tecnologia                             |
| ------ | ---------------- | -------------------------------------- |
| API    | `api/`           | Rust, Axum, SQLx                       |
| Agente | `api/src/bin/agente/` | Rust (serviço no Linux, Windows e macOS) |
| Painel | `web/`           | Next.js, Better Auth, TanStack Query   |
| Banco  | `compose.yml`    | PostgreSQL 18 + TimescaleDB            |

O painel é o servidor de autenticação (Better Auth); a API valida o mesmo
cookie de sessão com o segredo compartilhado.

## Rodando localmente

Use Rust 1.100.1 ou mais recente, Node.js, pnpm 11 e Docker.

1. Copie os `.env.example` (raiz, `api/` e `web/`) para `.env` e preencha.
2. Suba o banco: `docker compose up -d`
3. Instale as dependências: `pnpm install`
4. Rode as migrations: `pnpm --filter @argos/api db:migrate`
5. Suba a API: `pnpm --filter @argos/api dev` (porta 3333)
6. Suba o painel: `pnpm --filter @argos/web dev` (porta 3000)
7. Crie o primeiro usuário com `ALLOW_REGISTRATION=true` (ele vira administrador)
   e desligue o cadastro em seguida.

Para usar um banco do Argos em Go, execute o mesmo `db:migrate` antes de subir
a API Rust. O comando consulta `goose_db_version` e aplica as migrations pendentes.
Execute `pnpm --filter @argos/api test` para testar o código Rust. Ao alterar uma
rota ou seus tipos, atualize `api/src/openapi.json` e execute
`pnpm --filter @argos/api types` para gerar o contrato TypeScript do painel.

## Agente

### Chave de assinatura

O agente só aceita atualizações assinadas. Gere a chave uma vez, fora do repositório:

```sh
AGENT_SIGNING_KEY=/caminho/seguro/argos-agente.key pnpm --filter @argos/api agente:chave
```

O comando grava a chave privada no caminho indicado e a pública em
`api/cmd/agente/assinatura.pub`. Guarde um backup da chave privada. Se perder a
chave, será necessário reinstalar os agentes. Em um servidor Argos existente,
use o `AGENT_SIGNING_KEY` atual. `pnpm --filter @argos/api agente:publica` deriva
a chave pública correspondente. O agente requer a chave pública embutida para
se instalar e se comunicar com a API.

### Build

- Linux e Windows. No Linux, instale `gcc-aarch64-linux-gnu` e
  `gcc-mingw-w64-x86-64` (nomes no Debian/Ubuntu). Adicione os alvos com
  `rustup target add x86_64-unknown-linux-gnu aarch64-unknown-linux-gnu x86_64-pc-windows-gnu`.
  Execute `pnpm --filter @argos/api build:agente` para compilar e assinar.
- macOS. Em um Mac com as ferramentas de linha de comando do Xcode, copie
  `assinatura.pub` para `api/cmd/agente/`. Execute
  `rustup target add aarch64-apple-darwin x86_64-apple-darwin` e
  `pnpm --filter @argos/api build:agente:mac`. Copie os binários para o diretório
  `AGENT_DIST_DIR` do servidor. O próximo `build:agente` assina esses binários.
- Para compilar e assinar só para a máquina atual, use
  `pnpm --filter @argos/api build:agente --local`.

### Instalação

No painel, em **Dispositivos → Adicionar dispositivo**, copie o comando para o
sistema e rode como administrador. O comando traz um token de cadastro que vale
1 hora. Use HTTPS. Para desenvolvimento local, o agente também aceita HTTP em
`localhost` e `127.0.0.1`. No Linux, a instalação como serviço usa systemd.

## Produção

- API e painel escutam só em `127.0.0.1`; um proxy reverso (ex.: Caddy com CA
  interna) faz o HTTPS.
- Processos gerenciados pelo pm2 (`ecosystem.config.cjs` em `api/` e `web/`).
- Os workflows em `.github/workflows/` fazem o deploy num runner self-hosted.
  Prepare o toolchain Rust e os compiladores cruzados da seção Build no runner
  da API antes do primeiro deploy em Rust.

## Versionamento

Cada mudança vem com um changeset (`.changeset/`). Ao chegar na `main`, o
workflow **Release** gera versão, CHANGELOG, tags `@argos/<pacote>@<versão>`
e as releases. Só o servidor com a variável `RELEASE_VERSIONAR=true` cria o
commit de versão; os demais apenas publicam as releases das tags.

## Segurança

Encontrou uma vulnerabilidade? Não abra issue pública: entre em contato pelo
e-mail do perfil do autor.

## Licença

[MIT](LICENSE)
