module.exports = {
  apps: [
    {
      name: 'argos-api',
      // binário Go (pnpm build); a própria api lê o .env da pasta `cwd`
      script: 'dist/argos-server',
      interpreter: 'none',
      cwd: __dirname,
      // só o Caddy (HTTPS) acessa pela rede; tem prioridade sobre o .env
      env: {
        SERVER_HOST: '127.0.0.1',
      },
      // o avaliador de alertas roda dentro da api: precisa de uma instância só
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      error_file: './logs/api-error.log',
      out_file: './logs/api-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      time: true,
    },
  ],
}
