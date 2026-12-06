import { spawnSync } from 'node:child_process'
import { constants, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync, copyFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'

const pasta = fileURLToPath(new URL('../', import.meta.url))
const modo = process.argv[2]
const arquivoEnv = join(pasta, '.env')
const env = { ...(existsSync(arquivoEnv) ? parseEnv(readFileSync(arquivoEnv, 'utf8')) : {}), ...process.env }
const dist = resolve(pasta, env.AGENT_DIST_DIR || 'dist')
const exe = process.platform === 'win32' ? '.exe' : ''
const agentes = /^argos-agente-(linux|darwin|windows)-(amd64|arm64)(\.exe)?$/

function rodar(comando, args, { capturar = false, ambiente = env } = {}) {
  const resultado = spawnSync(comando, args, {
    cwd: pasta,
    env: ambiente,
    stdio: capturar ? ['ignore', 'pipe', 'inherit'] : 'inherit',
    encoding: 'utf8',
  })
  if (resultado.error) throw resultado.error
  if (resultado.status !== 0) throw new Error(`${comando} terminou com código ${resultado.status}`)
  return resultado.stdout
}

function compilar(binario, feature, alvo, ambiente) {
  const args = ['build', '--locked', '--release', '--no-default-features', '--features', feature, '--bin', binario]
  if (alvo) args.push('--target', alvo)
  rodar('cargo', args, { ambiente })
}

function diretorioAlvo() {
  return JSON.parse(rodar('cargo', ['metadata', '--locked', '--no-deps', '--format-version', '1'], { capturar: true })).target_directory
}

function prepararAgentes() {
  const mac = modo === 'mac'
  const local = process.argv.includes('--local')
  const ambiente = {
    ...env,
    CARGO_TARGET_AARCH64_UNKNOWN_LINUX_GNU_LINKER: env.CARGO_TARGET_AARCH64_UNKNOWN_LINUX_GNU_LINKER || 'aarch64-linux-gnu-gcc',
    CARGO_TARGET_X86_64_PC_WINDOWS_GNU_LINKER: env.CARGO_TARGET_X86_64_PC_WINDOWS_GNU_LINKER || 'x86_64-w64-mingw32-gcc',
  }
  let alvos
  if (local) {
    const plataforma = process.platform
    const arquitetura = { x64: 'amd64', arm64: 'arm64' }[process.arch]
    if (!arquitetura || !['linux', 'win32', 'darwin'].includes(plataforma)) throw new Error('Plataforma do agente sem suporte')
    const nome = `argos-agente-${plataforma === 'win32' ? 'windows' : plataforma}-${arquitetura}${exe}`
    alvos = [[null, nome]]
  } else if (mac) {
    if (process.platform !== 'darwin') throw new Error('Compile os binários do macOS em um Mac')
    alvos = [['aarch64-apple-darwin', 'argos-agente-darwin-arm64'], ['x86_64-apple-darwin', 'argos-agente-darwin-amd64']]
  } else {
    if (process.platform !== 'linux') throw new Error('Compile o pacote Linux/Windows no Linux ou use build:agente --local')
    alvos = [
      ['x86_64-unknown-linux-gnu', 'argos-agente-linux-amd64'],
      ['aarch64-unknown-linux-gnu', 'argos-agente-linux-arm64'],
      ['x86_64-pc-windows-gnu', 'argos-agente-windows-amd64.exe'],
    ]
  }

  const assinar = ['run', '--locked', '--release', '--no-default-features', '--features', 'assinatura', '--bin', 'argos-assinar', '--']
  const publica = join(pasta, 'cmd', 'agente', 'assinatura.pub')
  if (!mac) rodar('cargo', [...assinar, 'publica'])
  if (!existsSync(publica) || Buffer.from(readFileSync(publica, 'utf8').trim(), 'base64').length !== 32) {
    throw new Error('Forneça a chave pública do Argos em cmd/agente/assinatura.pub')
  }

  const alvoBase = diretorioAlvo()
  mkdirSync(dist, { recursive: true })
  const temporario = mkdtempSync(join(dist, '.argos-build-'))
  try {
    if (!mac && !local) {
      for (const arquivo of readdirSync(dist, { withFileTypes: true })) {
        if (arquivo.isFile() && agentes.test(arquivo.name) && arquivo.name.startsWith('argos-agente-darwin-')) {
          copyFileSync(join(dist, arquivo.name), join(temporario, arquivo.name), constants.COPYFILE_EXCL)
        }
      }
    }
    for (const [alvo, nome] of alvos) {
      compilar('argos-agente', 'distribuicao', alvo, ambiente)
      const extensao = nome.endsWith('.exe') ? '.exe' : ''
      copyFileSync(join(alvoBase, alvo || '', 'release', `argos-agente${extensao}`), join(temporario, nome))
    }
    if (!mac) rodar('cargo', assinar, { ambiente: { ...env, AGENT_DIST_DIR: temporario } })
    for (const nome of readdirSync(temporario)) {
      renameSync(join(temporario, nome), join(dist, nome))
    }
  } finally {
    rmSync(temporario, { recursive: true })
  }
}

switch (modo) {
  case 'servidor': {
    compilar('argos-server', 'servidor')
    const destino = join(pasta, 'dist')
    mkdirSync(destino, { recursive: true })
    const caminho = join(destino, `argos-server${exe}`)
    const temporario = `${caminho}.${process.pid}.tmp`
    copyFileSync(join(diretorioAlvo(), 'release', `argos-server${exe}`), temporario)
    renameSync(temporario, caminho)
    break
  }
  case 'agentes':
  case 'mac':
    prepararAgentes()
    break
  case 'tipos':
    writeFileSync(join(pasta, 'openapi.json'), rodar('cargo', [
      'run', '--locked', '--no-default-features', '--features', 'servidor', '--bin', 'argos-server', '--', 'openapi',
    ], { capturar: true }))
    break
  case 'iniciar':
    rodar(join(pasta, `dist/argos-server${exe}`), [])
    break
  default:
    throw new Error('Modo de build inválido')
}
