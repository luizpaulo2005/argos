module.exports = {
  apps: [
    {
      name: 'argos-web',
      // `pnpm build` gera o standalone e o postbuild copia .next/static e public
      script: '.next/standalone/web/server.js',
      cwd: __dirname,
      // segredos do servidor (Better Auth, banco) em runtime; as NEXT_PUBLIC_*
      // já foram fixadas no build
      // eslint-disable-next-line n/no-path-concat
      node_args: `--env-file=${__dirname}/.env.production`,
      env: {
        PORT: process.env.PORT || 4800,
        NODE_ENV: 'production',
        // só o Caddy (HTTPS) acessa pela rede; fixo porque o shell já define HOSTNAME
        HOSTNAME: '127.0.0.1',
      },
      instances: 1,
      exec_mode: 'cluster',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      error_file: './logs/web-error.log',
      out_file: './logs/web-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      time: true,
    },
  ],
}
