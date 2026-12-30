const SEM_CONEXAO =
  'Sem conexão com o servidor. Confira a rede, a VPN ou o certificado.'

// o Better Auth devolve mensagens em inglês: textos fixos, como no web.
// 400/401 é a credencial; o resto é servidor, rede, VPN ou certificado
const mensagemErroLogin = (status: number, credencial: string) => {
  if (status === 429) return 'Muitas tentativas. Aguarde e tente de novo.'
  if (status === 400 || status === 401) return credencial
  return status ? `O servidor recusou o login (erro ${status}).` : SEM_CONEXAO
}

export { mensagemErroLogin, SEM_CONEXAO }
