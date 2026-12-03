-- +goose Up
-- uma regra global por tipo; limite em % (ignorado no offline)
CREATE TABLE "regraAlerta" (
  tipo text PRIMARY KEY CHECK (tipo IN ('offline', 'cpu', 'memoria', 'disco')),
  limite double precision NOT NULL,
  -- tempo contínuo na condição antes de alertar (offline: minutos sem contato)
  minutos integer NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

INSERT INTO "regraAlerta" (tipo, limite, minutos) VALUES
  ('offline', 0, 2),
  ('cpu', 90, 5),
  ('memoria', 90, 5),
  ('disco', 90, 0);

CREATE TABLE alerta (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  "dispositivoId" uuid NOT NULL REFERENCES dispositivo (id) ON DELETE CASCADE,
  tipo text NOT NULL,
  -- ponto de montagem no alerta de disco; vazio nos outros
  alvo text NOT NULL DEFAULT '',
  valor double precision NOT NULL,
  "iniciadoEm" timestamptz NOT NULL DEFAULT now(),
  "resolvidoEm" timestamptz
);

-- no máximo um alerta aberto por dispositivo + tipo + alvo
CREATE UNIQUE INDEX alerta_aberto_idx ON alerta ("dispositivoId", tipo, alvo) WHERE "resolvidoEm" IS NULL;
CREATE INDEX "alerta_iniciadoEm_idx" ON alerta ("iniciadoEm" DESC);

-- +goose Down
DROP TABLE alerta;
DROP TABLE "regraAlerta";
