-- +goose Up
CREATE EXTENSION IF NOT EXISTS timescaledb;

CREATE TABLE dispositivo (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  nome text NOT NULL,
  hostname text NOT NULL,
  ip text NOT NULL,
  sistema text NOT NULL,
  plataforma text NOT NULL,
  "versaoSistema" text NOT NULL,
  kernel text NOT NULL,
  arquitetura text NOT NULL,
  "versaoAgente" text NOT NULL,
  -- sha256 do token do agente; o token em si só existe no agente
  "tokenHash" text NOT NULL UNIQUE,
  -- retrato da última coleta, para a listagem não consultar a metrica
  "cpuUso" double precision NOT NULL DEFAULT 0,
  "memoriaUsada" bigint NOT NULL DEFAULT 0,
  "memoriaTotal" bigint NOT NULL DEFAULT 0,
  uptime bigint NOT NULL DEFAULT 0,
  discos jsonb NOT NULL DEFAULT '[]',
  "ultimoContato" timestamptz NOT NULL DEFAULT now(),
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

-- hypertable: o Timescale particiona por "coletadoEm" automaticamente
CREATE TABLE metrica (
  "dispositivoId" uuid NOT NULL REFERENCES dispositivo (id) ON DELETE CASCADE,
  "coletadoEm" timestamptz NOT NULL,
  "cpuUso" double precision NOT NULL,
  load1 double precision NOT NULL,
  "memoriaUsada" bigint NOT NULL,
  "memoriaTotal" bigint NOT NULL,
  "swapUsada" bigint NOT NULL,
  "swapTotal" bigint NOT NULL,
  "redeRecebidosBps" bigint NOT NULL,
  "redeEnviadosBps" bigint NOT NULL
) WITH (
  tsdb.hypertable,
  tsdb.partition_column = 'coletadoEm',
  -- segmentby é lido como SQL: sem as aspas duplas o nome vira minúsculo
  tsdb.segmentby = '"dispositivoId"'
);
CREATE INDEX "metrica_dispositivoId_coletadoEm_idx" ON metrica ("dispositivoId", "coletadoEm" DESC);

-- ponytail: só 30 dias de dados brutos; agregado contínuo de 1h quando precisar de histórico maior
SELECT add_retention_policy('metrica', INTERVAL '30 days');

-- +goose Down
SELECT remove_retention_policy('metrica');
DROP TABLE metrica;
DROP TABLE dispositivo;
