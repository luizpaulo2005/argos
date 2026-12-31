# @argos/web

## 1.1.2
### Patch Changes

- Adicionar dispositivo: aviso no lugar do comando quando o endereço não é https, que o agente recusa, e lembrete de que o comando com localhost só vale na própria máquina

## 1.1.1
### Patch Changes

- Dialogs não passam mais da altura da página: limite de 85vh, com título e botões fixos e só o conteúdo rolando

## 1.1.0
### Minor Changes

- Login pelo app mobile: o Better Auth aceita sessões vindas do app (plugin expo e origem argos://)

## 1.0.4
### Patch Changes

- Updated dependencies [72e39a5]
  - @argos/api@1.0.3

## 1.0.3
### Patch Changes

- Updated dependencies [4ca3cb4]
  - @argos/api@1.0.2

## 1.0.2
### Patch Changes

- Updated dependencies [86dbc9e]
  - @argos/api@1.0.1

## 1.0.1
### Patch Changes

- ab50955: update theme colors

## 1.0.0
### Major Changes

- b194cfb: Primeira versão em produção (1.0.0): SERVER_HOST na api, ecosystem do pm2 (web na 4800 e api na 4801) e cópia dos arquivos estáticos do Next no postbuild

### Minor Changes

- 7964820: Regra de alerta de temperatura da CPU (padrão 85 °C por 5 minutos), editável na tela de regras e com aviso no Telegram
- ec9bfbc: Alertas de offline, CPU, memória e disco com regras globais editáveis no painel e aviso no Telegram
- 5cf7cb9: Agente 1.1.0: bateria (carga, carregando, saúde e ciclos) com card, gráfico e coluna na lista; temperaturas de CPU, GPU, discos, bateria e outros componentes num card do detalhe
- 1d0f2b8: Cargos pelo plugin admin do better-auth (administrador e leitor, sem impersonate) com a api exigindo administrador para alterar dados, e verificação em duas etapas (TOTP) com códigos de backup, páginas de segurança da conta e de usuários
- 95e97f4: Comandos remotos: desligar, reiniciar e atualizar o agente pelo painel (agente 0.5.0+), com registro de quem pediu; botão para atualizar todos os agentes e coluna com a versão do agente
- 5919e31: Dispositivo pessoal (sem desligar/reiniciar e sem alerta de offline) e comandos de instalação para outro endereço do servidor, como o IP da VPN
- 123ce23: Endurecimento de segurança: binários do agente assinados com ed25519 e conferidos antes de atualizar (agente 1.2.0), agente só aceita https fora do localhost, comando de instalação com token de cadastro que vale 1h e limite de cadastros por minuto, administrador precisa da verificação em duas etapas, sessão de 24h, segredo do Better Auth com no mínimo 32 caracteres, CSP com nonce, timeouts e headers de segurança na api e bloqueio de escrita vinda de outra origem
- 2e68412: Eventos: cadastro e remoção de dispositivos, comandos enviados (com quem pediu) e agentes atualizados (resumo por versão) no Telegram e na nova aba Eventos, com liga/desliga por tipo na tela de Alertas
- 8bc4f4b: Monitoramento inicial: agente com métricas e inventário de hardware (memórias, discos físicos e monitores), api em Go e painel web com login e dispositivos
- 2ca3240: Botão para reiniciar só o serviço do agente pelo painel (agente 0.6.0+), com versão mínima por tipo de comando
- 9b82bb6: Renomear dispositivos com um nome amigável (ex: "PC do João"); o hostname continua visível na lista e no detalhe
- c762920: Temperatura da CPU (agente 0.7.0+): coletada a cada 30s, com card e gráfico no detalhe e coluna na lista de dispositivos

### Patch Changes

- 5f1e065: Atualização automática do agente: a api serve os binários e o agente troca a si mesmo quando o binário muda; comando de instalação baixa o agente direto da api
- 7febaea: Agente 0.7.1 ignora os volumes internos do macOS (/dev, Preboot, VM, Update, assets do sistema); nomes longos de disco cortam com reticências no painel
- 23e9225: Favicon do Argos (olho com linha de pulso) e o mesmo logo no topo da sidebar
- 08e93b1: Botões de comando ocultos para agentes anteriores à 0.5.0, com aviso de que atualizam sozinhos
- 2b2ac78: Pacotes renomeados para @argos e exemplo de endereço da VPN trocado por um IP genérico
- Updated dependencies [ee6018c]
- Updated dependencies [7964820]
- Updated dependencies [ec9bfbc]
- Updated dependencies [5f1e065]
- Updated dependencies [25525e4]
- Updated dependencies [616e225]
- Updated dependencies [5cf7cb9]
- Updated dependencies [1d0f2b8]
- Updated dependencies [95e97f4]
- Updated dependencies [b194cfb]
- Updated dependencies [7febaea]
- Updated dependencies [5919e31]
- Updated dependencies [123ce23]
- Updated dependencies [2e68412]
- Updated dependencies [8bc4f4b]
- Updated dependencies [2ca3240]
- Updated dependencies [9b82bb6]
- Updated dependencies [2b2ac78]
- Updated dependencies [c762920]
  - @argos/api@1.0.0
