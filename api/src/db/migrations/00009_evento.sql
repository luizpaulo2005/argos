-- +goose Up
-- histórico de eventos (cadastro, remoção, comandos, atualização de agente)
CREATE TABLE evento (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  tipo text NOT NULL CHECK (tipo IN (
    'dispositivo-cadastrado', 'dispositivo-removido', 'comando-enviado', 'agente-atualizado'
  )),
  -- nulo depois que o dispositivo é removido; o nome fica guardado
  "dispositivoId" uuid REFERENCES dispositivo (id) ON DELETE SET NULL,
  "dispositivoNome" text NOT NULL,
  -- quem fez pelo painel; nulo quando vem do agente
  "usuarioNome" text,
  detalhe text NOT NULL DEFAULT '',
  -- nulo = ainda não passou pelo Telegram (o avaliador de alertas envia)
  "notificadoEm" timestamptz,
  "createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX "evento_createdAt_idx" ON evento ("createdAt" DESC);
CREATE INDEX "evento_pendente_idx" ON evento ("createdAt") WHERE "notificadoEm" IS NULL;

-- liga/desliga o aviso no Telegram por tipo (o histórico grava sempre)
CREATE TABLE "regraEvento" (
  tipo text PRIMARY KEY CHECK (tipo IN (
    'dispositivo-cadastrado', 'dispositivo-removido', 'comando-enviado', 'agente-atualizado'
  )),
  ativo boolean NOT NULL DEFAULT true,
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

INSERT INTO "regraEvento" (tipo) VALUES
  ('dispositivo-cadastrado'),
  ('dispositivo-removido'),
  ('comando-enviado'),
  ('agente-atualizado');

-- +goose Down
DROP TABLE "regraEvento";
DROP TABLE evento;
