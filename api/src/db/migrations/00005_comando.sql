-- +goose Up
-- comandos do painel para o agente; também é o registro de quem pediu o quê
CREATE TABLE comando (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  "dispositivoId" uuid NOT NULL REFERENCES dispositivo (id) ON DELETE CASCADE,
  tipo text NOT NULL CHECK (tipo IN ('desligar', 'reiniciar', 'atualizar')),
  "solicitadoPor" text REFERENCES "user" (id) ON DELETE SET NULL,
  -- pendente até o agente buscar; pendente com mais de 5 min = expirado
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'enviado')),
  "enviadoEm" timestamptz,
  "createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX "comando_dispositivoId_status_idx" ON comando ("dispositivoId", status);

-- +goose Down
DROP TABLE comando;
