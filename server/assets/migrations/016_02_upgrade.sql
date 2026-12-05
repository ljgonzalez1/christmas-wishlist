-- Release 16.2, upgrading a 16.1 database in place. Additive only: no table, column or row is deleted (the passkeys
-- tables of 16 stay as they are, unused, so nothing anybody saved is lost).

-- 1. Four buckets (assets, profiles, gifts, app) instead of one: each file store_files tracks says which bucket it
--    lives in. The files themselves are copied from the old single bucket by the app at start-up
--    (server/modules/storage/legacy-storage-upgrade.ts), which never deletes the old bucket.
ALTER TABLE store_files ADD COLUMN bucket text;
UPDATE store_files SET bucket = CASE WHEN purpose = 'log' THEN 'app' ELSE 'gifts' END;
ALTER TABLE store_files ALTER COLUMN bucket SET NOT NULL;
ALTER TABLE store_files ADD CONSTRAINT store_files_bucket_check CHECK (bucket IN ('assets', 'profiles', 'gifts', 'app'));
ALTER TABLE store_files ADD CONSTRAINT store_files_log_bucket_check CHECK (purpose <> 'log' OR bucket = 'app');
ALTER TABLE store_files DROP CONSTRAINT store_files_pkey;
ALTER TABLE store_files ADD PRIMARY KEY (bucket, key);

-- 2. Every photo in up to four sizes: the stored one (at most 4096 px a side, never enlarged) and smaller copies of
--    at most 256, 512 and 1024 px (only those smaller than the stored one; never distorted). `variants` lists the
--    copies made; NULL `variants_done_at` = still to be made (photos of 16 are done in the background, one at a time,
--    and the stored one serves meanwhile).
ALTER TABLE images ADD COLUMN variants smallint[] NOT NULL DEFAULT '{}'
  CHECK (variants <@ ARRAY[256, 512, 1024]::smallint[]);
ALTER TABLE images ADD COLUMN variants_done_at timestamptz;
ALTER TABLE images ADD COLUMN variants_attempts smallint NOT NULL DEFAULT 0 CHECK (variants_attempts BETWEEN 0 AND 100);
CREATE INDEX images_variants_pending_idx ON images (created_at) WHERE variants_done_at IS NULL;

-- 3. What the giver really paid for what they took (it may differ from the asked price): their budget counts it
--    instead of the price. Kept while an account is frozen, like the rest of the reservation.
ALTER TABLE gift_reservations ADD COLUMN paid_amount bigint CHECK (paid_amount IS NULL OR paid_amount BETWEEN 0 AND 999999999999);
ALTER TABLE held_reservations ADD COLUMN paid_amount bigint;

-- 4. Money and gift cards: a giver may give MORE than the asked maximum (the page asks them to confirm), never less
--    than the minimum. Same functions as before, only the upper bound is gone.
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

CREATE OR REPLACE FUNCTION money_pledges_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  gift_row gifts%ROWTYPE;
BEGIN
  PERFORM assert_member(NEW.giver_id);
  SELECT * INTO gift_row FROM gifts WHERE id = NEW.gift_id;
  IF gift_row.kind IS DISTINCT FROM 'money' THEN
    RAISE EXCEPTION 'only money gifts take pledges' USING ERRCODE = 'check_violation';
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

CREATE OR REPLACE FUNCTION freeze_account(account_id uuid) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  -- 1) Their own reservations are remembered, then released (cancelling their split invitations)
  INSERT INTO held_reservations (user_id, gift_id, quantity, amount, status, note, reserved_at, paid_amount)
    SELECT reserver_id, gift_id, quantity, amount, status, note, reserved_at, paid_amount FROM gift_reservations WHERE reserver_id = account_id
    ON CONFLICT (user_id, gift_id) DO UPDATE
      SET quantity = EXCLUDED.quantity, amount = EXCLUDED.amount, status = EXCLUDED.status, note = EXCLUDED.note,
          reserved_at = EXCLUDED.reserved_at, paid_amount = EXCLUDED.paid_amount, held_at = now();
  PERFORM set_config('lista.cancel_reason', 'reserver_blocked', true);
  DELETE FROM gift_reservations WHERE reserver_id = account_id;
  -- 2) Their participations in other people's splits are suspended (excluded from every sum)
  UPDATE split_invitations SET suspended_from = status, status = 'suspended'
   WHERE invitee_user_id = account_id AND status IN ('pending', 'accepted');
  -- 3) Their own gifts disappear while blocked: whoever reserved them is released and told
  PERFORM release_reservations_of_owner(account_id, 'owner_blocked');
END $$;

CREATE OR REPLACE FUNCTION unfreeze_account(account_id uuid) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  invitation split_invitations;
  held held_reservations;
BEGIN
  -- 1) Take back held reservations whose units are still free (gift still there, owner active, not received; the
  --    reservation guard checks the units of the gift or of its group); a gift card's amount is taken back while it
  --    still reaches the current minimum
  FOR held IN
    SELECT h.* FROM held_reservations h JOIN gifts g ON g.id = h.gift_id JOIN users o ON o.id = g.owner_id
     WHERE h.user_id = account_id AND NOT g.received AND o.status = 'active' AND g.withdrawn_at IS NULL
       AND (g.kind <> 'giftcard' OR h.amount >= g.amount_min)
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
  DELETE FROM held_reservations WHERE user_id = account_id;
  -- 2) Restore suspended participations that still fit
  FOR invitation IN SELECT * FROM split_invitations WHERE invitee_user_id = account_id AND status = 'suspended' ORDER BY created_at LOOP
    PERFORM restore_participation(invitation);
  END LOOP;
END $$;
