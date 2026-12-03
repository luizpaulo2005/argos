-- +goose Up
-- reiniciar só o serviço do agente (agente 0.6.0+)
ALTER TABLE comando DROP CONSTRAINT comando_tipo_check;
ALTER TABLE comando ADD CONSTRAINT comando_tipo_check
  CHECK (tipo IN ('desligar', 'reiniciar', 'atualizar', 'reiniciar-agente'));

-- +goose Down
DELETE FROM comando WHERE tipo = 'reiniciar-agente';
ALTER TABLE comando DROP CONSTRAINT comando_tipo_check;
ALTER TABLE comando ADD CONSTRAINT comando_tipo_check
  CHECK (tipo IN ('desligar', 'reiniciar', 'atualizar'));
