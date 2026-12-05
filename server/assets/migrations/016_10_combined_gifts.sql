-- 16.9.0: combined gifts ("regalos combinados", the sets of 16.8.0) with alternatives that carry their own units
-- ("5 × A" or "3 among B and C"), the admin's own e-mails to members and the add-options reminder e-mails (both
-- counted per person), invitations a member sends once the admin allows it, the once-per-gift reminder of the
-- recommended fields, the notice after signing up, and one phone per account.
--
-- Additive except where the request asks for it: a phone shared by several accounts stays with the account created
-- first and is cleared on the others (each one recorded in the activity log). Every existing set element becomes an
-- alternative of its own of one unit, exactly what it meant in 16.8.0; nothing else changes in gifts, reservations,
-- groups, ids or stored files.

-- 1) Alternatives: a part of a set chooses between alternatives; an alternative is one element ("5 × A") or several
--    sharing its units ("3 among B and C": any mix adding up to 3 per set)
CREATE TABLE gift_part_alternatives (
  id          uuid PRIMARY KEY,
  part_id     uuid NOT NULL REFERENCES gift_group_parts(id) ON DELETE CASCADE,
  -- Its place in the part, as its owner orders them
  position    integer NOT NULL DEFAULT 0 CHECK (position BETWEEN 0 AND 100000),
  -- How many units of its elements one set takes (shared among its elements when it has several)
  units       smallint NOT NULL DEFAULT 1 CHECK (units BETWEEN 1 AND 20),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX gift_part_alternatives_part_idx ON gift_part_alternatives (part_id, position);
CREATE TRIGGER gift_part_alternatives_touch_trg BEFORE UPDATE ON gift_part_alternatives FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

ALTER TABLE gifts ADD COLUMN alternative_id uuid REFERENCES gift_part_alternatives(id);
-- 16.9.0: the owner saw (once) which recommended fields this gift lacks and kept it that way
ALTER TABLE gifts ADD COLUMN recommendations_seen_at timestamptz;

-- Every element of 16.8.0 becomes its own alternative of one unit (same id as the element: nothing to look up). The
-- element only gains the link: its "last changed" stays as it was (nobody edited it)
INSERT INTO gift_part_alternatives (id, part_id, position, units, created_at)
  SELECT element.id, element.part_id, COALESCE(element.option_position, 0), 1, element.created_at
    FROM gifts element WHERE element.part_id IS NOT NULL;
ALTER TABLE gifts DISABLE TRIGGER gifts_touch_trg;
UPDATE gifts SET alternative_id = id WHERE part_id IS NOT NULL;
ALTER TABLE gifts ENABLE TRIGGER gifts_touch_trg;
ALTER TABLE gifts ADD CONSTRAINT gifts_set_alternative CHECK ((part_id IS NULL) = (alternative_id IS NULL));
CREATE INDEX gifts_alternative_idx ON gifts (alternative_id) WHERE alternative_id IS NOT NULL;

-- Units of a group taken, by everyone (p_reserver NULL) or by one giver: the options of a group add up their units;
-- a set counts whole sets (each alternative a giver chose holds its units times the sets that giver gives)
CREATE OR REPLACE FUNCTION gift_group_taken(p_group uuid, p_reserver uuid) RETURNS integer LANGUAGE sql STABLE AS $$
  SELECT COALESCE(SUM(per_giver.units), 0)::integer
    FROM (SELECT by_alternative.reserver_id,
                 CASE WHEN by_alternative.is_set THEN MAX(CEIL(by_alternative.total::numeric / by_alternative.units))::integer
                      ELSE SUM(by_alternative.total)::integer END AS units
            FROM (SELECT taken.reserver_id, grp.kind = 'set' AS is_set, element.alternative_id, COALESCE(alternative.units, 1) AS units,
                         SUM(taken.quantity) AS total
                    FROM gift_reservations taken
                    JOIN gifts element ON element.id = taken.gift_id
                    JOIN gift_groups grp ON grp.id = element.group_id
                    LEFT JOIN gift_part_alternatives alternative ON alternative.id = element.alternative_id
                   WHERE element.group_id = p_group AND (p_reserver IS NULL OR taken.reserver_id = p_reserver)
                   GROUP BY taken.reserver_id, grp.kind, element.alternative_id, alternative.units) by_alternative
           GROUP BY by_alternative.reserver_id, by_alternative.is_set) per_giver
$$;

-- An element of a set belongs to one of its parts and to one alternative of that part, nothing else has either; the
-- composition of a set somebody gives stays as they chose it (no element joins it or changes part or alternative)
CREATE OR REPLACE FUNCTION gifts_set_part_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  group_kind text;
BEGIN
  SELECT kind INTO group_kind FROM gift_groups WHERE id = NEW.group_id;
  IF group_kind = 'set' THEN
    IF NEW.part_id IS NULL OR NOT EXISTS (SELECT 1 FROM gift_group_parts WHERE id = NEW.part_id AND group_id = NEW.group_id) THEN
      RAISE EXCEPTION 'an element of a set belongs to one of its parts' USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.alternative_id IS NULL OR NOT EXISTS (SELECT 1 FROM gift_part_alternatives WHERE id = NEW.alternative_id AND part_id = NEW.part_id) THEN
      RAISE EXCEPTION 'an element of a set belongs to an alternative of its part' USING ERRCODE = 'check_violation';
    END IF;
    IF (TG_OP = 'INSERT' OR NEW.part_id IS DISTINCT FROM OLD.part_id OR NEW.group_id IS DISTINCT FROM OLD.group_id
        OR NEW.alternative_id IS DISTINCT FROM OLD.alternative_id)
       AND gift_group_taken(NEW.group_id, NULL) > 0 THEN
      RAISE EXCEPTION 'the composition of a set somebody gives stays' USING ERRCODE = 'check_violation';
    END IF;
  ELSIF NEW.part_id IS NOT NULL OR NEW.alternative_id IS NOT NULL THEN
    RAISE EXCEPTION 'only the elements of a set have a part' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER gifts_set_part_guard_trg ON gifts;
CREATE TRIGGER gifts_set_part_guard_trg BEFORE INSERT OR UPDATE OF group_id, part_id, alternative_id ON gifts FOR EACH ROW EXECUTE FUNCTION gifts_set_part_guard();

-- An alternative without elements is gone
CREATE FUNCTION gifts_alternative_cleanup() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.alternative_id IS NOT NULL AND (TG_OP = 'DELETE' OR NEW.alternative_id IS DISTINCT FROM OLD.alternative_id) THEN
    DELETE FROM gift_part_alternatives alternative WHERE alternative.id = OLD.alternative_id
       AND NOT EXISTS (SELECT 1 FROM gifts WHERE alternative_id = OLD.alternative_id);
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER gifts_alternative_cleanup_trg AFTER DELETE OR UPDATE OF alternative_id ON gifts FOR EACH ROW EXECUTE FUNCTION gifts_alternative_cleanup();

-- Alternatives stay in their part; their units stay while somebody gives the set (and none is added then)
CREATE FUNCTION gift_part_alternatives_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.part_id <> OLD.part_id THEN
    RAISE EXCEPTION 'an alternative stays in its part' USING ERRCODE = 'check_violation';
  END IF;
  IF (TG_OP = 'INSERT' OR NEW.units <> OLD.units)
     AND gift_group_taken((SELECT group_id FROM gift_group_parts WHERE id = NEW.part_id), NULL) > 0 THEN
    RAISE EXCEPTION 'the composition of a set somebody gives stays' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER gift_part_alternatives_guard_trg BEFORE INSERT OR UPDATE ON gift_part_alternatives FOR EACH ROW EXECUTE FUNCTION gift_part_alternatives_guard();

-- A member reserves other people's gifts only, never more units than are left; a gift card once, for an amount in
-- its range (checked when the amount is set, so a later change of the range never invalidates it). The elements of a
-- set are checked as whole sets when the transaction commits (gift_set_claims_check): only the bound of one element
-- here (its alternative's units times the sets asked for).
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

-- A set is given whole, checked when the transaction commits: each alternative a giver chose holds its units times
-- the same number of sets (shared any way among its elements), every part with as many alternatives as it asks for
-- (fewer only when it has fewer), and the sets of every giver together never exceed what the set asks for
CREATE OR REPLACE FUNCTION gift_set_claims_check() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  changed_gift uuid;
  changed_reserver uuid;
  set_id uuid;
  set_quantity integer;
  part record;
  chosen_alternative record;
  sets_given integer;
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
    sets_given := NULL;
    FOR chosen_alternative IN
      SELECT alternative.units, SUM(r.quantity)::integer AS total
        FROM gift_reservations r JOIN gifts element ON element.id = r.gift_id
        JOIN gift_part_alternatives alternative ON alternative.id = element.alternative_id
       WHERE element.group_id = set_id AND r.reserver_id = changed_reserver
       GROUP BY alternative.id, alternative.units
    LOOP
      IF chosen_alternative.total % chosen_alternative.units <> 0
         OR (sets_given IS NOT NULL AND sets_given <> chosen_alternative.total / chosen_alternative.units) THEN
        RAISE EXCEPTION 'every element of a set is given for the same number of sets' USING ERRCODE = 'check_violation';
      END IF;
      sets_given := chosen_alternative.total / chosen_alternative.units;
    END LOOP;
    FOR part IN SELECT p.id, p.pick_min, p.pick_max FROM gift_group_parts p WHERE p.group_id = set_id LOOP
      SELECT count(*) FILTER (WHERE alternatives.is_taken), count(*) FILTER (WHERE alternatives.is_offered OR alternatives.is_taken)
        INTO chosen, part_size
        FROM (SELECT EXISTS (SELECT 1 FROM gifts element JOIN gift_reservations r ON r.gift_id = element.id AND r.reserver_id = changed_reserver
                              WHERE element.alternative_id = alternative.id) AS is_taken,
                     EXISTS (SELECT 1 FROM gifts element WHERE element.alternative_id = alternative.id AND element.withdrawn_at IS NULL) AS is_offered
                FROM gift_part_alternatives alternative WHERE alternative.part_id = part.id) alternatives;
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

-- 2) The notice after signing up ("nothing on a list is promised"), shown once to every account created from now on
ALTER TABLE users ADD COLUMN expectations_pending boolean NOT NULL DEFAULT false;

-- 3) E-mails sent to a member one by one and counted per person: the admin's own messages (at most 5 in a moving
--    window of 2 days counted in blocks of 6 hours) and the add-options reminders (at most one a day)
CREATE TABLE member_mails (
  id          bigserial PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('admin', 'reminder')),
  -- The admin who wrote it (admin messages)
  sent_by     uuid REFERENCES users(id) ON DELETE SET NULL,
  subject     text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 200),
  status      text NOT NULL CHECK (status IN ('sent', 'failed')),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX member_mails_user_idx ON member_mails (user_id, kind, created_at DESC);

-- 4) Invitations: the admin allows a member to invite one person; the member writes the address once and the link
--    (only its hash is kept) lets that person create an account that joins the family at once
CREATE TABLE account_invitations (
  id                uuid PRIMARY KEY,
  inviter_id        uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  granted_by        uuid REFERENCES users(id) ON DELETE SET NULL,
  granted_at        timestamptz NOT NULL DEFAULT now(),
  email             text CHECK (email IS NULL OR (char_length(email) BETWEEN 5 AND 254 AND email = lower(email) AND email !~ '\s')),
  token_hash        text UNIQUE CHECK (token_hash IS NULL OR token_hash ~ '^[0-9a-f]{64}$'),
  sent_at           timestamptz,
  expires_at        timestamptz,
  accepted_user_id  uuid REFERENCES users(id) ON DELETE SET NULL,
  accepted_at       timestamptz,
  revoked_at        timestamptz,
  CONSTRAINT account_invitations_sent CHECK ((sent_at IS NULL) = (email IS NULL) AND (sent_at IS NULL) = (token_hash IS NULL) AND (sent_at IS NULL) = (expires_at IS NULL)),
  CONSTRAINT account_invitations_accepted CHECK (accepted_at IS NULL OR (sent_at IS NOT NULL AND accepted_user_id IS NOT NULL))
);
-- One permission waiting to be used per member
CREATE UNIQUE INDEX account_invitations_open_idx ON account_invitations (inviter_id) WHERE sent_at IS NULL AND revoked_at IS NULL;
CREATE INDEX account_invitations_inviter_idx ON account_invitations (inviter_id, granted_at DESC);

-- 5) One phone per account: a phone several accounts share stays with the one created first (recorded in the
--    activity log for every account that loses it); from now on the database refuses a repeated phone
INSERT INTO audit_log (actor_id, action, target_type, target_id, details)
  SELECT NULL, 'phone_duplicate_cleared', 'user', ranked.user_id::text, jsonb_build_object('keptBy', ranked.first_user::text)
    FROM (SELECT profile.user_id,
                 first_value(profile.user_id) OVER (PARTITION BY profile.phone ORDER BY account.created_at, account.id) AS first_user,
                 row_number() OVER (PARTITION BY profile.phone ORDER BY account.created_at, account.id) AS place
            FROM user_profiles profile JOIN users account ON account.id = profile.user_id
           WHERE profile.phone IS NOT NULL) ranked
   WHERE ranked.place > 1;
UPDATE user_profiles profile SET phone = NULL
  FROM (SELECT profile.user_id, row_number() OVER (PARTITION BY profile.phone ORDER BY account.created_at, account.id) AS place
          FROM user_profiles profile JOIN users account ON account.id = profile.user_id
         WHERE profile.phone IS NOT NULL) ranked
 WHERE profile.user_id = ranked.user_id AND ranked.place > 1;
CREATE UNIQUE INDEX user_profiles_phone_unique ON user_profiles (phone) WHERE phone IS NOT NULL;

SELECT attach_clean_text_triggers();
