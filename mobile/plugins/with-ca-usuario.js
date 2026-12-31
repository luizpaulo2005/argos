const {
  copyFileSync,
  existsSync,
  mkdirSync,
  writeFileSync,
} = require('node:fs')
const { join } = require('node:path')
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins')

// opcional e fora do git (identifica a rede interna): com o arquivo, o APK já
// sai confiando na CA do Caddy e o celular não precisa instalar nada
const certificado = 'certificates/caddy-local-root.crt'

// O Android ignora CA instalada pelo usuário; sem isto o app recusa o HTTPS do
// Caddy com CA interna. http só no build de debug (o Metro precisa)
const montarXml = (http, temCa) => `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="${http}">
    <trust-anchors>
      <certificates src="system" />
      <certificates src="user" />
      ${temCa ? '<certificates src="@raw/caddy_local_root" />' : ''}
    </trust-anchors>
  </base-config>
</network-security-config>
`

const gravarXml = (raizAndroid, variante, http, temCa) => {
  const pasta = join(raizAndroid, 'app/src', variante, 'res/xml')
  mkdirSync(pasta, { recursive: true })
  writeFileSync(
    join(pasta, 'network_security_config.xml'),
    montarXml(http, temCa),
  )
}

const withCaUsuario = (config) => {
  const comManifesto = withAndroidManifest(config, (mod) => {
    const [aplicacao] = mod.modResults.manifest.application
    aplicacao.$['android:networkSecurityConfig'] =
      '@xml/network_security_config'
    return mod
  })

  return withDangerousMod(comManifesto, [
    'android',
    (mod) => {
      const { projectRoot, platformProjectRoot } = mod.modRequest
      const origem = join(projectRoot, certificado)
      const temCa = existsSync(origem)

      if (temCa) {
        const pasta = join(platformProjectRoot, 'app/src/main/res/raw')
        mkdirSync(pasta, { recursive: true })
        copyFileSync(origem, join(pasta, 'caddy_local_root.crt'))
      }

      gravarXml(platformProjectRoot, 'main', false, temCa)
      gravarXml(platformProjectRoot, 'debug', true, temCa)
      return mod
    },
  ])
}

module.exports = withCaUsuario
