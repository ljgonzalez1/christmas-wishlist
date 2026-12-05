-- 16.11.1: a part of a combined gift may be optional ("maybe D, if someone wants to give it"): whoever gives the set
-- may leave it out. A part asks for between pick_min and pick_max of its alternatives; pick_min may now be 0.
-- Only that rule is widened: no table, column, row or id changes, and every existing part keeps asking for exactly
-- what it asked for (all of them have pick_min 1 or more). The checks that run when a set is given already accept
-- a part with nothing chosen when it asks for at least 0.

-------------------------------------------------------------------------------------------------------------
-- The old rule (pick_min from 1 to 20), whatever name it got, is replaced by the same one from 0 to 20.
DO $$
DECLARE
  rule_name text;
BEGIN
  FOR rule_name IN
    SELECT conname FROM pg_constraint
     WHERE conrelid = 'gift_group_parts'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) LIKE '%pick_min >= 1%'
  LOOP
    EXECUTE format('ALTER TABLE gift_group_parts DROP CONSTRAINT %I', rule_name);
  END LOOP;
END $$;
ALTER TABLE gift_group_parts ADD CONSTRAINT gift_group_parts_pick_min_check CHECK (pick_min BETWEEN 0 AND 20);
