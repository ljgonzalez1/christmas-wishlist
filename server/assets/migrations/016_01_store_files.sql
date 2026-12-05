-- Release 16.1. Files of the file store that no other row points at, so the clean-up job can find and delete them:
-- the pictures shared by many gifts (_art/…: money, the generic and the company gift cards), kept while they are
-- used, and the copies of the log published for the admin on the photo address (_logs/<random uuid>.<ext>), kept
-- until they expire. A copy of the log is only served while its row says it is alive.
CREATE TABLE store_files (
  key         text PRIMARY KEY CHECK (char_length(key) BETWEEN 8 AND 200 AND key !~ '\.\.'),
  purpose     text NOT NULL CHECK (purpose IN ('art', 'log')),
  label       text NOT NULL DEFAULT '' CHECK (char_length(label) <= 120),
  bytes       bigint NOT NULL DEFAULT 0 CHECK (bytes >= 0),
  created_at  timestamptz NOT NULL DEFAULT now(),
  used_at     timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz,
  CHECK (purpose <> 'log' OR expires_at IS NOT NULL),
  CHECK (used_at >= created_at)
);
CREATE INDEX store_files_expiry_idx ON store_files (expires_at) WHERE expires_at IS NOT NULL;
CREATE INDEX store_files_use_idx ON store_files (purpose, used_at);

SELECT attach_clean_text_triggers();
