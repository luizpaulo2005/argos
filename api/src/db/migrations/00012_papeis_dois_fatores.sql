-- +goose Up
-- papéis: admin faz tudo; leitor só vê. Hoje o mais antigo (dono do sistema) vira admin
UPDATE "user" SET role = 'leitor' WHERE role IS NULL OR role NOT IN ('admin', 'leitor');
UPDATE "user" SET role = 'admin'
WHERE id = (SELECT id FROM "user" ORDER BY "createdAt" LIMIT 1);

ALTER TABLE "user"
  ALTER COLUMN role SET DEFAULT 'leitor',
  ALTER COLUMN role SET NOT NULL,
  ADD CONSTRAINT "user_role_check" CHECK (role IN ('admin', 'leitor'));

-- instalação nova: o primeiro cadastro vira admin (o better-auth não conhece o papel)
-- +goose StatementBegin
CREATE FUNCTION primeiro_usuario_admin() RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "user") THEN
    NEW.role := 'admin';
  END IF;
  RETURN NEW;
END
$$ LANGUAGE plpgsql;
-- +goose StatementEnd

CREATE TRIGGER primeiro_usuario_admin
BEFORE INSERT ON "user"
FOR EACH ROW EXECUTE FUNCTION primeiro_usuario_admin();

-- verificação em duas etapas: plugin twoFactor do better-auth (schema da 1.7.29)
ALTER TABLE "user" ADD COLUMN "twoFactorEnabled" boolean DEFAULT false;

CREATE TABLE "twoFactor" (
  id text PRIMARY KEY,
  secret text NOT NULL,
  "backupCodes" text NOT NULL,
  "userId" text NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  verified boolean DEFAULT true,
  "failedVerificationCount" integer DEFAULT 0,
  "lockedUntil" timestamptz
);
CREATE INDEX "twoFactor_secret_idx" ON "twoFactor" (secret);
CREATE INDEX "twoFactor_userId_idx" ON "twoFactor" ("userId");

-- +goose Down
DROP TABLE "twoFactor";
ALTER TABLE "user" DROP COLUMN "twoFactorEnabled";
DROP TRIGGER primeiro_usuario_admin ON "user";
DROP FUNCTION primeiro_usuario_admin();
ALTER TABLE "user"
  DROP CONSTRAINT "user_role_check",
  ALTER COLUMN role DROP NOT NULL,
  ALTER COLUMN role DROP DEFAULT;
