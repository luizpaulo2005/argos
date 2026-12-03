-- +goose Up
-- temperatura da CPU em °C (agente 0.7.0+); nulo = sem sensor ou agente antigo
ALTER TABLE metrica ADD COLUMN "temperaturaCpu" double precision;
ALTER TABLE dispositivo ADD COLUMN "temperaturaCpu" double precision;

-- +goose Down
ALTER TABLE dispositivo DROP COLUMN "temperaturaCpu";
ALTER TABLE metrica DROP COLUMN "temperaturaCpu";
