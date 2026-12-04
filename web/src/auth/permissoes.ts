import { createAccessControl } from 'better-auth/plugins/access'
import { defaultStatements } from 'better-auth/plugins/admin/access'

// Permissões do plugin admin do better-auth. Lista explícita, sem espalhar o
// adminAc: impersonate (entrar como outro usuário) fica de fora de propósito
const ac = createAccessControl(defaultStatements)

const admin = ac.newRole({
  user: [
    'create',
    'list',
    'set-role',
    'ban',
    'delete',
    'set-password',
    'get',
    'update',
  ],
  session: ['list', 'revoke', 'delete'],
})

// leitor só consulta o painel; a api em Go barra o resto pelo mesmo papel
const leitor = ac.newRole({ user: [], session: [] })

const roles = { admin, leitor }

export { ac, roles }
