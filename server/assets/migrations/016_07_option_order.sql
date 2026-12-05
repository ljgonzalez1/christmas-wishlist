-- 16.6.1: the owner of a group of options sets their order, so whoever gives sees them in that same order. Additive:
-- one column (its place in the group; null for a gift on its own), filled for the options already saved in the order
-- they were added (what the lists showed until now), and a trigger that puts a new option last and clears the place
-- of a gift leaving its group. No id, row or stored file changes.

ALTER TABLE gifts ADD COLUMN option_position integer CHECK (option_position IS NULL OR option_position BETWEEN 0 AND 100000);

UPDATE gifts SET option_position = ordered.position
  FROM (SELECT id, (row_number() OVER (PARTITION BY group_id ORDER BY created_at, id) - 1)::integer AS position
          FROM gifts WHERE group_id IS NOT NULL) ordered
 WHERE gifts.id = ordered.id;

-- A new option goes last in its group; a gift leaving its group forgets its place
CREATE FUNCTION gifts_option_position() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.group_id IS NULL THEN
    NEW.option_position := NULL;
  ELSIF TG_OP = 'INSERT' OR NEW.group_id IS DISTINCT FROM OLD.group_id THEN
    NEW.option_position := (SELECT COALESCE(MAX(option.option_position) + 1, 0) FROM gifts option
                             WHERE option.group_id = NEW.group_id AND option.id <> NEW.id);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER gifts_option_position_trg BEFORE INSERT OR UPDATE OF group_id ON gifts FOR EACH ROW EXECUTE FUNCTION gifts_option_position();
