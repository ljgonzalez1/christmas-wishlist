-- Deterministic description of the "public" schema (same schema, same text): its SHA-256 is part of the
-- deployment ID, and tests/db/upgrade.sh compares it between an upgraded and a fresh database.
SELECT string_agg(line, E'\n' ORDER BY line) AS description FROM (
  SELECT 'T ' || class.relname || ' ' || class.relkind::text || ' ' || class.relpersistence::text AS line
    FROM pg_class class JOIN pg_namespace namespace ON namespace.oid = class.relnamespace
   WHERE namespace.nspname = 'public' AND class.relkind IN ('r', 'p', 'v', 'm')
  UNION ALL
  SELECT 'C ' || table_name || '.' || column_name || ' ' || data_type || ' ' || is_nullable || ' ' || COALESCE(column_default, '')
    FROM information_schema.columns WHERE table_schema = 'public' AND table_name <> 'schema_migrations'
  UNION ALL
  SELECT 'K ' || conrelid::regclass::text || ' ' || conname || ' ' || pg_get_constraintdef(oid)
    FROM pg_constraint WHERE connamespace = 'public'::regnamespace
  UNION ALL
  SELECT 'I ' || indexname || ' ' || indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename <> 'schema_migrations'
  UNION ALL
  SELECT 'G ' || pg_get_triggerdef(trigger_entry.oid)
    FROM pg_trigger trigger_entry JOIN pg_class class ON class.oid = trigger_entry.tgrelid
    JOIN pg_namespace namespace ON namespace.oid = class.relnamespace
   WHERE namespace.nspname = 'public' AND NOT trigger_entry.tgisinternal
  UNION ALL
  SELECT 'F ' || procedure.proname || '(' || pg_get_function_identity_arguments(procedure.oid) || ') ' || md5(procedure.prosrc)
    FROM pg_proc procedure WHERE procedure.pronamespace = 'public'::regnamespace
) schema_lines;
