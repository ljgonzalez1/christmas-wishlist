-- 16.8.0: sets ("conjuntos"). A set is one gift made of several elements given together (a mechanical pencil, its
-- leads and an eraser), each element an ordinary item with its own photo, price and links. Its elements are arranged
-- in parts: a part with one element is always included; a part with several is a choice ("A or B") where whoever
-- gives picks between pick_min and pick_max of them (at least one). Additive: every existing group stays a group of
-- options (kind 'options'), no row, id or stored file changes, and nothing changes for options.

ALTER TABLE gift_groups ADD COLUMN kind text NOT NULL DEFAULT 'options' CHECK (kind IN ('options', 'set'));

CREATE TABLE gift_group_parts (
  id          uuid PRIMARY KEY,
  group_id    uuid NOT NULL REFERENCES gift_groups(id) ON DELETE CASCADE,
  -- Its place in the set, as its owner orders the parts
  position    integer NOT NULL DEFAULT 0 CHECK (position BETWEEN 0 AND 100000),
  -- What the choice is ("Portaminas"), optional
  label       text CHECK (label IS NULL OR (char_length(label) BETWEEN 1 AND 120 AND label !~ '[<>]')),
  -- How many of its elements are given (a part with fewer elements asks for all it has)
  pick_min    smallint NOT NULL DEFAULT 1 CHECK (pick_min BETWEEN 1 AND 20),
  pick_max    smallint NOT NULL DEFAULT 1 CHECK (pick_max BETWEEN 1 AND 20),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT gift_group_parts_picks CHECK (pick_min <= pick_max)
);
CREATE INDEX gift_group_parts_group_idx ON gift_group_parts (group_id, position);
CREATE TRIGGER gift_group_parts_touch_trg BEFORE UPDATE ON gift_group_parts FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- An element's part (only the elements of a set have one)
ALTER TABLE gifts ADD COLUMN part_id uuid REFERENCES gift_group_parts(id);
ALTER TABLE gifts ADD CONSTRAINT gifts_set_part CHECK (part_id IS NULL OR group_id IS NOT NULL);
CREATE INDEX gifts_part_idx ON gifts (part_id) WHERE part_id IS NOT NULL;

-- Units of a group taken, by everyone (p_reserver NULL) or by one giver: the options of a group add up their units;
-- a set counts whole sets (every row of one giver's set carries the number of sets that giver gives)
CREATE FUNCTION gift_group_taken(p_group uuid, p_reserver uuid) RETURNS integer LANGUAGE sql STABLE AS $$
  SELECT COALESCE(SUM(per.units), 0)::integer
    FROM (SELECT CASE WHEN grp.kind = 'set' THEN MAX(taken.quantity) ELSE SUM(taken.quantity) END AS units
            FROM gift_reservations taken
            JOIN gifts element ON element.id = taken.gift_id
            JOIN gift_groups grp ON grp.id = element.group_id
           WHERE element.group_id = p_group AND (p_reserver IS NULL OR taken.reserver_id = p_reserver)
           GROUP BY taken.reserver_id, grp.kind) per
$$;

-- An element of a set belongs to one of its parts, nothing else has a part; the composition of a set somebody gives
-- stays as they chose it (no element joins it or changes part)
CREATE FUNCTION gifts_set_part_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  group_kind text;
BEGIN
  SELECT kind INTO group_kind FROM gift_groups WHERE id = NEW.group_id;
  IF group_kind = 'set' THEN
    IF NEW.part_id IS NULL OR NOT EXISTS (SELECT 1 FROM gift_group_parts WHERE id = NEW.part_id AND group_id = NEW.group_id) THEN
      RAISE EXCEPTION 'an element of a set belongs to one of its parts' USING ERRCODE = 'check_violation';
    END IF;
    IF (TG_OP = 'INSERT' OR NEW.part_id IS DISTINCT FROM OLD.part_id OR NEW.group_id IS DISTINCT FROM OLD.group_id)
       AND gift_group_taken(NEW.group_id, NULL) > 0 THEN
      RAISE EXCEPTION 'the composition of a set somebody gives stays' USING ERRCODE = 'check_violation';
    END IF;
  ELSIF NEW.part_id IS NOT NULL THEN
    RAISE EXCEPTION 'only the elements of a set have a part' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER gifts_set_part_guard_trg BEFORE INSERT OR UPDATE OF group_id, part_id ON gifts FOR EACH ROW EXECUTE FUNCTION gifts_set_part_guard();

-- A part without elements is gone
CREATE FUNCTION gifts_part_cleanup() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.part_id IS NOT NULL AND (TG_OP = 'DELETE' OR NEW.part_id IS DISTINCT FROM OLD.part_id) THEN
    DELETE FROM gift_group_parts part WHERE part.id = OLD.part_id AND NOT EXISTS (SELECT 1 FROM gifts WHERE part_id = OLD.part_id);
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER gifts_part_cleanup_trg AFTER DELETE OR UPDATE OF part_id ON gifts FOR EACH ROW EXECUTE FUNCTION gifts_part_cleanup();

-- Parts belong to a set and stay in it; how many elements a part asks for stays while somebody gives the set
CREATE FUNCTION gift_group_parts_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM gift_groups WHERE id = NEW.group_id AND kind = 'set') THEN
    RAISE EXCEPTION 'only a set has parts' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.group_id <> OLD.group_id THEN
    RAISE EXCEPTION 'a part stays in its set' USING ERRCODE = 'check_violation';
  END IF;
  IF (TG_OP = 'INSERT' OR NEW.pick_min <> OLD.pick_min OR NEW.pick_max <> OLD.pick_max) AND gift_group_taken(NEW.group_id, NULL) > 0 THEN
    RAISE EXCEPTION 'the composition of a set somebody gives stays' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER gift_group_parts_guard_trg BEFORE INSERT OR UPDATE ON gift_group_parts FOR EACH ROW EXECUTE FUNCTION gift_group_parts_guard();

-- A group becomes a set (or a set a group of options) only while nobody gives it
CREATE FUNCTION gift_groups_kind_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.kind <> OLD.kind AND gift_group_taken(NEW.id, NULL) > 0 THEN
    RAISE EXCEPTION 'a group somebody gives keeps its kind' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER gift_groups_kind_guard_trg BEFORE UPDATE OF kind ON gift_groups FOR EACH ROW EXECUTE FUNCTION gift_groups_kind_guard();

-- As before for gifts and options; the elements of a set are checked as whole sets when the transaction commits
-- (gift_set_claims_check), only the number of sets is bounded here
CREATE OR REPLACE FUNCTION gift_reservations_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  gift_row gifts%ROWTYPE;
  group_row gift_groups%ROWTYPE;
  taken integer;
BEGIN
  PERFORM assert_member(NEW.reserver_id);
  -- Always the group first, then the option: two givers of different options of one group are serialised
  SELECT * INTO group_row FROM gift_groups WHERE id = (SELECT group_id FROM gifts WHERE id = NEW.gift_id) FOR UPDATE;
  SELECT * INTO gift_row FROM gifts WHERE id = NEW.gift_id FOR UPDATE;
  IF gift_row.owner_id = NEW.reserver_id THEN
    RAISE EXCEPTION 'nobody reserves their own gift' USING ERRCODE = 'check_violation';
  END IF;
  IF gift_row.kind = 'money' THEN
    RAISE EXCEPTION 'money is pledged, never reserved' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW.reserver_id <> OLD.reserver_id OR NEW.gift_id <> OLD.gift_id) THEN
    RAISE EXCEPTION 'a reservation changes hands by releasing it first' USING ERRCODE = 'check_violation';
  END IF;
  IF (TG_OP = 'INSERT' OR NEW.quantity > OLD.quantity) AND gift_row.group_id IS NULL THEN
    SELECT COALESCE(SUM(quantity), 0) INTO taken FROM gift_reservations
     WHERE gift_id = NEW.gift_id AND reserver_id <> NEW.reserver_id;
    IF taken + NEW.quantity > gift_row.quantity THEN
      RAISE EXCEPTION 'more units than the gift has left' USING ERRCODE = 'check_violation';
    END IF;
  ELSIF group_row.kind = 'set' THEN
    IF NEW.quantity > group_row.quantity THEN
      RAISE EXCEPTION 'more sets than the set asks for' USING ERRCODE = 'check_violation';
    END IF;
  ELSIF TG_OP = 'INSERT' OR NEW.quantity > OLD.quantity THEN
    SELECT COALESCE(SUM(r.quantity), 0) INTO taken FROM gift_reservations r JOIN gifts option ON option.id = r.gift_id
     WHERE option.group_id = gift_row.group_id AND NOT (r.gift_id = NEW.gift_id AND r.reserver_id = NEW.reserver_id);
    IF taken + NEW.quantity > group_row.quantity THEN
      RAISE EXCEPTION 'more units than the group has left' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  IF gift_row.kind = 'giftcard' THEN
    IF NEW.quantity <> 1 OR NEW.amount IS NULL THEN
      RAISE EXCEPTION 'a gift card is claimed once, for an amount' USING ERRCODE = 'check_violation';
    END IF;
    IF (TG_OP = 'INSERT' OR NEW.amount IS DISTINCT FROM OLD.amount) AND NEW.amount < gift_row.amount_min THEN
      RAISE EXCEPTION 'the amount is under the gift card''s minimum' USING ERRCODE = 'check_violation';
    END IF;
  ELSIF NEW.amount IS NOT NULL THEN
    RAISE EXCEPTION 'only gift cards carry an amount' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

-- A set is given whole, checked when the transaction commits: each giver gives every element for the same number
-- of sets, every part with as many elements as it asks for (fewer only when it has fewer), and the sets of every
-- giver together never exceed what the set asks for
CREATE FUNCTION gift_set_claims_check() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  changed_gift uuid;
  changed_reserver uuid;
  set_id uuid;
  set_quantity integer;
  part record;
  chosen integer;
  part_size integer;
BEGIN
  IF TG_OP = 'DELETE' THEN
    changed_gift := OLD.gift_id;
    changed_reserver := OLD.reserver_id;
  ELSE
    changed_gift := NEW.gift_id;
    changed_reserver := NEW.reserver_id;
  END IF;
  SELECT grp.id, grp.quantity INTO set_id, set_quantity
    FROM gifts element JOIN gift_groups grp ON grp.id = element.group_id AND grp.kind = 'set' WHERE element.id = changed_gift;
  IF set_id IS NULL THEN RETURN NULL; END IF;
  IF EXISTS (SELECT 1 FROM gift_reservations r JOIN gifts element ON element.id = r.gift_id
              WHERE element.group_id = set_id AND r.reserver_id = changed_reserver) THEN
    IF (SELECT count(DISTINCT r.quantity) FROM gift_reservations r JOIN gifts element ON element.id = r.gift_id
         WHERE element.group_id = set_id AND r.reserver_id = changed_reserver) > 1 THEN
      RAISE EXCEPTION 'every element of a set is given for the same number of sets' USING ERRCODE = 'check_violation';
    END IF;
    FOR part IN SELECT p.id, p.pick_min, p.pick_max FROM gift_group_parts p WHERE p.group_id = set_id LOOP
      SELECT count(r.gift_id), count(*) FILTER (WHERE element.withdrawn_at IS NULL OR r.gift_id IS NOT NULL)
        INTO chosen, part_size
        FROM gifts element LEFT JOIN gift_reservations r ON r.gift_id = element.id AND r.reserver_id = changed_reserver
       WHERE element.part_id = part.id;
      IF chosen < LEAST(part.pick_min, part_size) OR chosen > LEAST(part.pick_max, part_size) THEN
        RAISE EXCEPTION 'a set is given whole: every part with the elements it asks for' USING ERRCODE = 'check_violation';
      END IF;
    END LOOP;
  END IF;
  IF gift_group_taken(set_id, NULL) > set_quantity THEN
    RAISE EXCEPTION 'more sets than the set has left' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER gift_set_claims_check_trg AFTER INSERT OR UPDATE OR DELETE ON gift_reservations
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION gift_set_claims_check();

-- A group's units never drop below what givers took (whole sets for a set)
CREATE OR REPLACE FUNCTION gift_groups_units_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.owner_id <> OLD.owner_id THEN
    RAISE EXCEPTION 'a group keeps its owner' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.quantity < OLD.quantity AND NEW.quantity < gift_group_taken(NEW.id, NULL) THEN
    RAISE EXCEPTION 'fewer units than givers already took' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

-- Unblocking: as before for gifts and options; a set is taken back whole (every element, the same sets, its parts
-- still as they were chosen, room left) or not at all, never half (and never failing the unblocking itself)
CREATE OR REPLACE FUNCTION unfreeze_account(account_id uuid) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  invitation split_invitations;
  held held_reservations;
  held_set record;
BEGIN
  -- 1) Take back held reservations whose units are still free (gift still there, owner active, not received; the
  --    reservation guard checks the units of the gift or of its group); a gift card's amount is taken back while it
  --    still reaches the current minimum
  FOR held IN
    SELECT h.* FROM held_reservations h JOIN gifts g ON g.id = h.gift_id JOIN users o ON o.id = g.owner_id
      LEFT JOIN gift_groups grp ON grp.id = g.group_id
     WHERE h.user_id = account_id AND NOT g.received AND o.status = 'active' AND g.withdrawn_at IS NULL
       AND (g.kind <> 'giftcard' OR h.amount >= g.amount_min) AND grp.kind IS DISTINCT FROM 'set'
     ORDER BY h.reserved_at
  LOOP
    BEGIN
      INSERT INTO gift_reservations (gift_id, reserver_id, quantity, amount, status, note, reserved_at, paid_amount)
        VALUES (held.gift_id, held.user_id, held.quantity, held.amount, held.status, held.note, held.reserved_at, held.paid_amount)
        ON CONFLICT (gift_id, reserver_id) DO NOTHING;
    EXCEPTION WHEN check_violation THEN
      NULL;  -- somebody else took those units meanwhile: this one is not restored
    END;
  END LOOP;
  -- 1b) Sets, each whole: checked at once (not at commit), so a set that changed or was taken meanwhile is simply
  --     not restored
  FOR held_set IN
    SELECT DISTINCT grp.id FROM held_reservations h JOIN gifts g ON g.id = h.gift_id JOIN gift_groups grp ON grp.id = g.group_id AND grp.kind = 'set'
     WHERE h.user_id = account_id
  LOOP
    BEGIN
      IF EXISTS (SELECT 1 FROM held_reservations h JOIN gifts g ON g.id = h.gift_id JOIN users o ON o.id = g.owner_id
                  WHERE h.user_id = account_id AND g.group_id = held_set.id AND (g.received OR g.withdrawn_at IS NOT NULL OR o.status <> 'active')) THEN
        RAISE EXCEPTION 'the set changed meanwhile' USING ERRCODE = 'check_violation';
      END IF;
      INSERT INTO gift_reservations (gift_id, reserver_id, quantity, amount, status, note, reserved_at, paid_amount)
        SELECT h.gift_id, h.user_id, h.quantity, h.amount, h.status, h.note, h.reserved_at, h.paid_amount
          FROM held_reservations h JOIN gifts g ON g.id = h.gift_id
         WHERE h.user_id = account_id AND g.group_id = held_set.id
        ON CONFLICT (gift_id, reserver_id) DO NOTHING;
      SET CONSTRAINTS gift_set_claims_check_trg IMMEDIATE;
      SET CONSTRAINTS gift_set_claims_check_trg DEFERRED;
    EXCEPTION WHEN check_violation THEN
      NULL;  -- changed or taken meanwhile: this set is not restored
    END;
  END LOOP;
  DELETE FROM held_reservations WHERE user_id = account_id;
  -- 2) Restore suspended participations that still fit
  FOR invitation IN SELECT * FROM split_invitations WHERE invitee_user_id = account_id AND status = 'suspended' ORDER BY created_at LOOP
    PERFORM restore_participation(invitation);
  END LOOP;
END $$;

SELECT attach_clean_text_triggers();
