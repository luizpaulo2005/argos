-- Inventário de hardware enviado pelo agente (ao iniciar e a cada 6h);
-- nulo até o primeiro envio
-- +goose Up
ALTER TABLE dispositivo
  ADD COLUMN inventario jsonb,
  ADD COLUMN "inventarioEm" timestamptz;

-- +goose Down
ALTER TABLE dispositivo
  DROP COLUMN "inventarioEm",
  DROP COLUMN inventario;
