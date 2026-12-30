const { mkdirSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins')

// O Android ignora CA instalada pelo usuário; sem isto o app recusa o HTTPS do
// Caddy com CA interna. http só no build de debug (o Metro precisa)
const montarXml = (http) => `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="${http}">
    <trust-anchors>
      <certificates src="system" />
      <certificates src="user" />
    </trust-anchors>
  </base-config>
</network-security-config>
`

const gravarXml = (raizAndroid, variante, http) => {
  const pasta = join(raizAndroid, 'app/src', variante, 'res/xml')
  mkdirSync(pasta, { recursive: true })
  writeFileSync(join(pasta, 'network_security_config.xml'), montarXml(http))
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
      gravarXml(mod.modRequest.platformProjectRoot, 'main', false)
      gravarXml(mod.modRequest.platformProjectRoot, 'debug', true)
      return mod
    },
  ])
}

module.exports = withCaUsuario
