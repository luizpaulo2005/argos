-- +goose Up
-- regra de temperatura da CPU; o limite dela é em °C, não em %
ALTER TABLE "regraAlerta" DROP CONSTRAINT "regraAlerta_tipo_check";
ALTER TABLE "regraAlerta" ADD CONSTRAINT "regraAlerta_tipo_check"
  CHECK (tipo IN ('offline', 'cpu', 'memoria', 'disco', 'temperatura'));

INSERT INTO "regraAlerta" (tipo, limite, minutos) VALUES ('temperatura', 85, 5);

-- +goose Down
DELETE FROM alerta WHERE tipo = 'temperatura';
DELETE FROM "regraAlerta" WHERE tipo = 'temperatura';
ALTER TABLE "regraAlerta" DROP CONSTRAINT "regraAlerta_tipo_check";
ALTER TABLE "regraAlerta" ADD CONSTRAINT "regraAlerta_tipo_check"
  CHECK (tipo IN ('offline', 'cpu', 'memoria', 'disco'));
