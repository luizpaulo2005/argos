-- +goose Up
-- aparelho pessoal (ex: notebook do funcionário via Tailscale): sem desligar/
-- reiniciar pelo painel e sem alerta de offline
ALTER TABLE dispositivo ADD COLUMN pessoal boolean NOT NULL DEFAULT false;

-- +goose Down
ALTER TABLE dispositivo DROP COLUMN pessoal;
