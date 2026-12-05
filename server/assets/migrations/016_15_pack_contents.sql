-- 16.14.0: a combined gift ("pack") may also hold money and gift cards among its elements, at its top level and in
-- each of its groups (parts). Whoever gives the pack chooses the amount of each one inside its range: it is kept as
-- the amount of that element's reservation (the total of its units, like a gift card's), never as a pledge. Standalone
-- money keeps its pledges and a group of options still holds ordinary gifts only.
-- Only rules are widened: no table, column, row or id changes. Every existing gift, group, reservation and pledge stays
-- exactly as it is (until now no money nor gift card could belong to a group, and a standalone gift card's units are
-- always 1, so every check below gives the same answer for them as before).

-------------------------------------------------------------------------------------------------------------
-- An element keeps one unit of its own (its units are its alternative's), whatever its kind. That only a combined
-- gift holds money and gift cards is checked by gifts_group_guard (a CHECK cannot read the group's kind).
DO $$
DECLARE
  rule_name text;
BEGIN
  FOR rule_name IN
    SELECT conname FROM pg_constraint
     WHERE conrelid = 'gifts'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) LIKE '%group_id IS NULL%kind%item%quantity = 1%'
  LOOP
    EXECUTE format('ALTER TABLE gifts DROP CONSTRAINT %I', rule_name);
  END LOOP;
END $$;
ALTER TABLE gifts ADD CONSTRAINT gifts_group_options CHECK (group_id IS NULL OR quantity = 1);

-- An option belongs to a group of the same owner; money and gift cards only to a combined gift; one that givers
-- already took stays where it is
CREATE OR REPLACE FUNCTION gifts_group_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.group_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gift_groups WHERE id = NEW.group_id AND owner_id = NEW.owner_id) THEN
    RAISE EXCEPTION 'an option belongs to a group of its owner' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.group_id IS NOT NULL AND NEW.kind <> 'item' AND NOT EXISTS (SELECT 1 FROM gift_groups WHERE id = NEW.group_id AND kind = 'set') THEN
    RAISE EXCEPTION 'only a combined gift holds money and gift cards' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.group_id IS DISTINCT FROM OLD.group_id
     AND EXISTS (SELECT 1 FROM gift_reservations WHERE gift_id = NEW.id) THEN
    RAISE EXCEPTION 'an option with givers stays in its group' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

-- A group becomes a set (or a set a group of options) only while nobody gives it; a set holding money or gift cards
-- stays a set
CREATE OR REPLACE FUNCTION gift_groups_kind_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.kind <> OLD.kind AND gift_group_taken(NEW.id, NULL) > 0 THEN
    RAISE EXCEPTION 'a group somebody gives keeps its kind' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.kind = 'options' AND EXISTS (SELECT 1 FROM gifts WHERE group_id = NEW.id AND kind <> 'item') THEN
    RAISE EXCEPTION 'a group of options holds ordinary gifts only' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

-- A member reserves other people's gifts only, never more units than are left; a gift card once, for an amount in
-- its range (checked when the amount is set, so a later change of the range never invalidates it). The elements of a
-- set are checked as whole sets when the transaction commits (gift_set_claims_check): only the bound of one element
-- here (its alternative's units times the sets asked for). 16.14.0: money and gift cards of a set are taken with the
-- set, for an amount that is the total of their units (at least the minimum for each unit); standalone money is still
-- pledged, never reserved.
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
  IF gift_row.kind = 'money' AND group_row.kind IS DISTINCT FROM 'set' THEN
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
    IF NEW.quantity > group_row.quantity * COALESCE((SELECT units FROM gift_part_alternatives WHERE id = gift_row.alternative_id), 1) THEN
      RAISE EXCEPTION 'more sets than the set asks for' USING ERRCODE = 'check_violation';
    END IF;
  ELSIF TG_OP = 'INSERT' OR NEW.quantity > OLD.quantity THEN
    SELECT COALESCE(SUM(r.quantity), 0) INTO taken FROM gift_reservations r JOIN gifts option ON option.id = r.gift_id
     WHERE option.group_id = gift_row.group_id AND NOT (r.gift_id = NEW.gift_id AND r.reserver_id = NEW.reserver_id);
    IF taken + NEW.quantity > group_row.quantity THEN
      RAISE EXCEPTION 'more units than the group has left' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  IF gift_row.kind IN ('giftcard', 'money') THEN
    IF (group_row.kind IS DISTINCT FROM 'set' AND NEW.quantity <> 1) OR NEW.amount IS NULL THEN
      RAISE EXCEPTION 'a gift card is claimed once, for an amount' USING ERRCODE = 'check_violation';
    END IF;
    IF (TG_OP = 'INSERT' OR NEW.amount IS DISTINCT FROM OLD.amount OR NEW.quantity IS DISTINCT FROM OLD.quantity)
       AND NEW.amount < gift_row.amount_min * NEW.quantity THEN
      RAISE EXCEPTION 'the amount is under the gift card''s minimum' USING ERRCODE = 'check_violation';
    END IF;
  ELSIF NEW.amount IS NOT NULL THEN
    RAISE EXCEPTION 'only gift cards carry an amount' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

-- Money gifts: one pledge per giver ("a copy" of the request with that person's amount), always within the range the
-- owner set at the time. 16.14.0: the money of a combined gift is given with the set, never pledged.
CREATE OR REPLACE FUNCTION money_pledges_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  gift_row gifts%ROWTYPE;
BEGIN
  PERFORM assert_member(NEW.giver_id);
  SELECT * INTO gift_row FROM gifts WHERE id = NEW.gift_id;
  IF gift_row.kind IS DISTINCT FROM 'money' THEN
    RAISE EXCEPTION 'only money gifts take pledges' USING ERRCODE = 'check_violation';
  END IF;
  IF gift_row.group_id IS NOT NULL THEN
    RAISE EXCEPTION 'the money of a combined gift is given with it, never pledged' USING ERRCODE = 'check_violation';
  END IF;
  IF gift_row.owner_id = NEW.giver_id THEN
    RAISE EXCEPTION 'nobody pledges to their own gift' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'INSERT' AND (gift_row.withdrawn_at IS NOT NULL OR gift_row.received) THEN
    RAISE EXCEPTION 'this gift no longer takes pledges' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.amount < gift_row.amount_min THEN
    RAISE EXCEPTION 'pledge under the requested minimum' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW.giver_id <> OLD.giver_id OR NEW.gift_id <> OLD.gift_id) THEN
    RAISE EXCEPTION 'a pledge never changes hands' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
