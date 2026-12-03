-- +goose Up
-- carga da bateria em % (nulo = sem bateria); agente 1.1.0+
ALTER TABLE metrica ADD COLUMN "bateriaCarga" double precision;
-- retrato atual: lista de temperaturas (CPU, GPU, discos...) e estado da bateria
ALTER TABLE dispositivo ADD COLUMN temperaturas jsonb NOT NULL DEFAULT '[]';
ALTER TABLE dispositivo ADD COLUMN bateria jsonb;

-- +goose Down
ALTER TABLE dispositivo DROP COLUMN bateria;
ALTER TABLE dispositivo DROP COLUMN temperaturas;
ALTER TABLE metrica DROP COLUMN "bateriaCarga";
