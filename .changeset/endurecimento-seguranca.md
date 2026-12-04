---
"@argos/api": minor
"@argos/web": minor
---

Endurecimento de segurança: binários do agente assinados com ed25519 e conferidos antes de atualizar (agente 1.2.0), agente só aceita https fora do localhost, comando de instalação com token de cadastro que vale 1h e limite de cadastros por minuto, administrador precisa da verificação em duas etapas, sessão de 24h, segredo do Better Auth com no mínimo 32 caracteres, CSP com nonce, timeouts e headers de segurança na api e bloqueio de escrita vinda de outra origem
