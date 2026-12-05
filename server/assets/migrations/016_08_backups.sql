-- 16.7.0: backups. Additive: one new table listing the backups saved in the backups' bucket (its object name and
-- where it lives, its version and what its manifest says), so the panel lists them without opening each file. The
-- bucket stays the reference: the list is rebuilt from it whenever asked. No existing table, row, id or stored file
-- changes; the backup schedule lives in "settings" (off until the admin turns it on).

CREATE TABLE backups (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  object_name    text NOT NULL UNIQUE CHECK (object_name ~ '^[a-z0-9][a-z0-9_-]{0,62}_v[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,4}_[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}-[0-9]{2}-[0-9]{2}Z(-[0-9]{1,3})?\.zip$'),
  kind           text NOT NULL CHECK (kind IN ('manual', 'automatic', 'pre_restore', 'uploaded')),
  app_version    text NOT NULL CHECK (app_version ~ '^[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,4}$'),
  database_name  text NOT NULL CHECK (char_length(database_name) BETWEEN 1 AND 63),
  created_at     timestamptz NOT NULL,
  bytes          bigint NOT NULL CHECK (bytes >= 0),
  sha256         text CHECK (sha256 IS NULL OR sha256 ~ '^[0-9a-f]{64}$'),
  -- Where it lives (bucket address or folder, never a key or a password)
  location       text NOT NULL CHECK (char_length(location) <= 600),
  manifest       jsonb NOT NULL,
  recorded_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX backups_created_at_idx ON backups (created_at DESC);

SELECT attach_clean_text_triggers();
