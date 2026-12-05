\set ON_ERROR_STOP 1
\pset format unaligned
\pset tuples_only on
-- Assertions: check(label, condition) fails the run when the condition is false; rejects(label, statement) when the
-- statement succeeds.
CREATE FUNCTION pg_temp.check(label text, condition boolean) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF condition IS NOT TRUE THEN RAISE EXCEPTION 'FAILED: %', label; END IF;
  RAISE NOTICE 'ok: %', label;
END $$;
CREATE FUNCTION pg_temp.rejects(label text, statement text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE statement;
  EXCEPTION WHEN others THEN
    RAISE NOTICE 'ok: % (%)', label, SQLERRM;
    RETURN;
  END;
  RAISE EXCEPTION 'FAILED: % was accepted', label;
END $$;
CREATE FUNCTION pg_temp.uid(name text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM users WHERE username = name $$;

-- Fixture: one admin (not a member) and five members; ids and public ids come from the application
INSERT INTO users (id, public_id, username, email, password_hash, role, status) VALUES
 (gen_random_uuid(), 'a00000000001', 'admin', 'admin@example.com', '$2b$10$abcdefghijklmnopqrstuuR6dJmCh1mYV1b0b1b1b1b1b1b1b1b1a', 'admin', 'active'),
 (gen_random_uuid(), 'a00000000002', 'ana', 'ana@example.com', '$2b$10$abcdefghijklmnopqrstuuR6dJmCh1mYV1b0b1b1b1b1b1b1b1b1a', 'user', 'active'),
 (gen_random_uuid(), 'a00000000003', 'beto', 'beto@example.com', '$2b$10$abcdefghijklmnopqrstuuR6dJmCh1mYV1b0b1b1b1b1b1b1b1b1a', 'user', 'active'),
 (gen_random_uuid(), 'a00000000004', 'caro', 'caro@example.com', '$2b$10$abcdefghijklmnopqrstuuR6dJmCh1mYV1b0b1b1b1b1b1b1b1b1a', 'user', 'active'),
 (gen_random_uuid(), 'a00000000005', 'dani', 'dani@example.com', '$2b$10$abcdefghijklmnopqrstuuR6dJmCh1mYV1b0b1b1b1b1b1b1b1b1a', 'user', 'active'),
 (gen_random_uuid(), 'a00000000006', 'eli', NULL, '$2b$10$abcdefghijklmnopqrstuuR6dJmCh1mYV1b0b1b1b1b1b1b1b1b1a', 'user', 'active');
INSERT INTO user_profiles (user_id, given_names, family_names) SELECT id, initcap(username), 'Test' FROM users WHERE username <> 'eli';
INSERT INTO user_profiles (user_id) SELECT id FROM users WHERE username = 'eli';
INSERT INTO user_settings (user_id) SELECT id FROM users;

SELECT pg_temp.rejects('public id is immutable', $$UPDATE users SET public_id = 'abcdefabcdef' WHERE username = 'ana'$$);
SELECT pg_temp.rejects('role is immutable', $$UPDATE users SET role = 'admin' WHERE username = 'ana'$$);
UPDATE users SET username = 'jefa' WHERE username = 'admin';
SELECT pg_temp.check('the admin may change its username', EXISTS (SELECT 1 FROM users WHERE username = 'jefa' AND role = 'admin'));
UPDATE users SET username = 'admin' WHERE username = 'jefa';
SELECT pg_temp.rejects('usernames stay unique', $$UPDATE users SET username = 'ana' WHERE username = 'admin'$$);
SELECT pg_temp.rejects('birthday needs day and month', $$UPDATE user_profiles SET birthday_day = 3 WHERE user_id = pg_temp.uid('ana')$$);
SELECT pg_temp.rejects('locale must look like xx_YY', $$UPDATE user_settings SET locale = 'deutsch' WHERE user_id = pg_temp.uid('ana')$$);
UPDATE user_settings SET locale = 'es_MX' WHERE user_id = pg_temp.uid('ana');

-- Categories: one name per language, unique per language
INSERT INTO categories (emoji) VALUES ('📚');
INSERT INTO category_names (category_id, language, name) VALUES (1, 'es', 'Libros'), (1, 'en', 'Books');
SELECT pg_temp.rejects('category names unique per language', $$INSERT INTO categories (emoji) VALUES ('📖'); INSERT INTO category_names VALUES (2, 'es', 'libros')$$);

-- Gifts and reservations
INSERT INTO gifts (id, owner_id, name, price, store, category_id) VALUES
 (gen_random_uuid(), pg_temp.uid('ana'), 'Consola', 300000, 'Tienda', 1),
 (gen_random_uuid(), pg_temp.uid('ana'), 'Libro', 15000, 'Tienda', 1),
 (gen_random_uuid(), pg_temp.uid('caro'), 'Bufanda', 20000, 'Tienda', NULL);
CREATE TEMP VIEW gift_ids AS SELECT name, id FROM gifts;
SELECT pg_temp.rejects('the admin owns no gifts', $$INSERT INTO gifts (id, owner_id, name, price, store) VALUES (gen_random_uuid(), pg_temp.uid('admin'), 'X', 1, 'T')$$);
INSERT INTO gift_reservations (gift_id, reserver_id) SELECT id, pg_temp.uid('beto') FROM gift_ids WHERE name = 'Consola';
INSERT INTO gift_reservations (gift_id, reserver_id, status) SELECT id, pg_temp.uid('caro'), 'purchased' FROM gift_ids WHERE name = 'Libro';
SELECT pg_temp.rejects('a single unit is reserved once', $$INSERT INTO gift_reservations (gift_id, reserver_id) SELECT id, pg_temp.uid('dani') FROM gifts WHERE name = 'Consola'$$);
SELECT pg_temp.rejects('nobody reserves their own gift', $$INSERT INTO gift_reservations (gift_id, reserver_id) SELECT id, pg_temp.uid('caro') FROM gifts WHERE name = 'Bufanda'$$);
SELECT pg_temp.rejects('the admin reserves nothing', $$INSERT INTO gift_reservations (gift_id, reserver_id) SELECT id, pg_temp.uid('admin') FROM gifts WHERE name = 'Bufanda'$$);
SELECT pg_temp.rejects('a reveal must be confirmed', $$UPDATE gift_reservations SET reveal_giver = true WHERE reserver_id = pg_temp.uid('beto')$$);
UPDATE gift_reservations SET reveal_giver = true, reveal_confirmed_at = now() WHERE reserver_id = pg_temp.uid('beto');

-- Splits: never over 100 %
INSERT INTO split_invitations (id, gift_id, inviter_id, invitee_user_id, invitee_email, suggested_bp, token_hash, expires_at)
SELECT gen_random_uuid(), g.id, pg_temp.uid('beto'), u.id, u.email, 3000, md5(u.username), now() + interval '7 days'
  FROM gift_ids g, users u WHERE g.name = 'Consola' AND u.username IN ('caro', 'dani', 'eli');
UPDATE split_invitations SET status = 'accepted', share_bp = 4000 WHERE invitee_user_id = pg_temp.uid('caro');
SELECT pg_temp.rejects('shares over 100 %', $$UPDATE split_invitations SET status = 'accepted', share_bp = 7000 WHERE invitee_user_id = pg_temp.uid('dani')$$);
UPDATE split_invitations SET status = 'accepted', share_bp = 6000 WHERE invitee_user_id = pg_temp.uid('dani');
SELECT pg_temp.check('accepted shares total 100 %', (SELECT sum(share_bp) FROM split_invitations WHERE status = 'accepted') = 10000);
SELECT pg_temp.rejects('even 0.01 % more is rejected', $$UPDATE split_invitations SET status = 'accepted', share_bp = 1 WHERE invitee_user_id = pg_temp.uid('eli')$$);

-- Block a participant: suspended (excluded from sums); unblock when the room was taken → cancelled
UPDATE users SET status = 'blocked' WHERE username = 'dani';
SELECT pg_temp.check('blocked participant suspended', (SELECT status = 'suspended' AND suspended_from = 'accepted' FROM split_invitations WHERE invitee_user_id = pg_temp.uid('dani')));
UPDATE split_invitations SET status = 'accepted', share_bp = 5000 WHERE invitee_user_id = pg_temp.uid('eli');
UPDATE users SET status = 'active' WHERE username = 'dani';
SELECT pg_temp.check('no room on unblock → share cancelled', (SELECT status = 'cancelled' AND cancel_reason = 'share_unavailable' FROM split_invitations WHERE invitee_user_id = pg_temp.uid('dani')));

-- Block the reserver: reservation held and released, invitations cancelled; unblock → taken back without the reveal
UPDATE users SET status = 'blocked' WHERE username = 'beto';
SELECT pg_temp.check('reservation released while blocked', NOT EXISTS (SELECT 1 FROM gift_reservations WHERE reserver_id = pg_temp.uid('beto')));
SELECT pg_temp.check('reservation held', (SELECT count(*) FROM held_reservations) = 1);
SELECT pg_temp.check('invitations cancelled by the block', (SELECT count(*) FROM split_invitations WHERE cancel_reason = 'reserver_blocked') = 2);
UPDATE users SET status = 'active' WHERE username = 'beto';
SELECT pg_temp.check('reservation taken back, reveal reset', (SELECT reserver_id = pg_temp.uid('beto') AND NOT reveal_giver FROM gift_reservations r JOIN gift_ids g ON g.id = r.gift_id WHERE g.name = 'Consola'));

-- Block the owner: whoever reserved her gifts is released and told; unblock → gifts come back free
UPDATE users SET status = 'blocked' WHERE username = 'ana';
SELECT pg_temp.check('owner blocked → her gifts released', NOT EXISTS (SELECT 1 FROM gift_reservations r JOIN gifts g ON g.id = r.gift_id WHERE g.owner_id = pg_temp.uid('ana')));
SELECT pg_temp.check('reservers told', (SELECT count(*) FROM notifications WHERE kind = 'reservation_released' AND reason = 'owner_unavailable') = 2);
UPDATE users SET status = 'active' WHERE username = 'ana';

-- Deleting an account: participations cancelled (kept), reservations released, foreign keys cascade
INSERT INTO gift_reservations (gift_id, reserver_id) SELECT id, pg_temp.uid('beto') FROM gift_ids WHERE name = 'Consola';
INSERT INTO gift_reservations (gift_id, reserver_id) SELECT id, pg_temp.uid('dani') FROM gift_ids WHERE name = 'Bufanda';
INSERT INTO split_invitations (id, gift_id, inviter_id, invitee_user_id, invitee_email, token_hash, expires_at, status, share_bp)
SELECT gen_random_uuid(), id, pg_temp.uid('beto'), pg_temp.uid('caro'), 'caro@example.com', md5('again'), now() + interval '7 days', 'accepted', 2500 FROM gift_ids WHERE name = 'Consola';
DELETE FROM users WHERE username = 'caro';
SELECT pg_temp.check('deleted owner → her gifts gone', NOT EXISTS (SELECT 1 FROM gifts WHERE name = 'Bufanda'));
SELECT pg_temp.check('deleted participant → cancelled, kept', (SELECT count(*) FILTER (WHERE status = 'cancelled') = count(*) AND count(*) > 0 FROM split_invitations WHERE invitee_email = 'caro@example.com'));
SELECT pg_temp.check('profile and settings cascade', NOT EXISTS (SELECT 1 FROM user_profiles p LEFT JOIN users u ON u.id = p.user_id WHERE u.id IS NULL));

-- Admin protections and members-only data
SELECT pg_temp.rejects('the admin cannot be deleted', $$DELETE FROM users WHERE username = 'admin'$$);
SELECT pg_temp.rejects('the admin cannot be blocked', $$UPDATE users SET status = 'blocked' WHERE username = 'admin'$$);
SELECT pg_temp.rejects('finances are members only', $$INSERT INTO finance_entries (id, user_id, kind, amount) VALUES (gen_random_uuid(), pg_temp.uid('admin'), 'income', 1)$$);
UPDATE user_settings SET starting_balance = -20000 WHERE user_id = pg_temp.uid('beto');
SELECT pg_temp.rejects('only the admin may be policy-exempt', $$UPDATE users SET password_policy_exempt = true WHERE username = 'ana'$$);
UPDATE users SET password_policy_exempt = true WHERE username = 'admin';

-- Notices of a split invitation go away with it
INSERT INTO notifications (user_id, kind, gift_name, invitation_id)
SELECT invitee_user_id, 'split_invite', 'Consola', id FROM split_invitations WHERE invitee_user_id = pg_temp.uid('eli');
DELETE FROM split_invitations WHERE invitee_user_id = pg_temp.uid('eli');
SELECT pg_temp.check('a notice disappears with its invitation', (SELECT count(*) FROM notifications WHERE user_id = pg_temp.uid('eli')) = 0);

-- The account view joins identity, profile and settings, never the password hash
SELECT pg_temp.check('account view has one row per user', (SELECT count(*) FROM account_details) = (SELECT count(*) FROM users));
SELECT pg_temp.check('account view hides the hash', NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'account_details' AND column_name = 'password_hash'));

-- Rate limits, settings, blocklists, alerts, deployment seed
SELECT pg_temp.check('rate limit allows 2 then waits', (SELECT rate_hit('t:1', 2, 60000) = 0 AND rate_hit('t:1', 2, 60000) = 0 AND rate_hit('t:1', 2, 60000) > 0));
INSERT INTO settings (key, value) VALUES ('announcement', NULL);
SELECT pg_temp.check('a NULL setting means the .env default', (SELECT value IS NULL FROM settings WHERE key = 'announcement'));
INSERT INTO password_blocklists (id, name, content, word_count, sha256) VALUES (gen_random_uuid(), 'custom', E'abc\nzzz\n', 2, repeat('a', 64));
SELECT pg_temp.rejects('blocklist names are slugs', $$INSERT INTO password_blocklists (id, name, content, word_count, sha256) VALUES (gen_random_uuid(), 'Bad Name', '', 0, repeat('b', 64))$$);
INSERT INTO system_alerts (fingerprint, kind, summary, detail) VALUES ('0123456789abcdef', 'external_service', 'Mail transport failing', 'stack…');
INSERT INTO alert_outbox (fingerprint, mini_log) VALUES ('0123456789abcdef', 'line 1');
UPDATE alert_outbox SET occurrences = occurrences + 1, first_occurrences = first_occurrences || now() WHERE fingerprint = '0123456789abcdef';
SELECT pg_temp.check('queued problem counts occurrences and keeps timestamps', (SELECT occurrences = 2 AND cardinality(first_occurrences) = 2 FROM alert_outbox));
SELECT pg_temp.rejects('alert kinds are slugs', $$INSERT INTO system_alerts (fingerprint, kind, summary, detail) VALUES ('fedcba9876543210', 'Bad Kind', 's', 'd')$$);
DELETE FROM system_alerts WHERE fingerprint = '0123456789abcdef';
SELECT pg_temp.check('deleting a logged problem empties its queue entry', (SELECT count(*) FROM alert_outbox) = 0);
SELECT pg_temp.check('the display name is derived from given and family names', (SELECT name = 'Ana Test' FROM user_profiles WHERE user_id = pg_temp.uid('ana')));
SELECT pg_temp.rejects('the derived name cannot be written', $$UPDATE user_profiles SET name = 'X' WHERE user_id = pg_temp.uid('ana')$$);
INSERT INTO gifts (id, owner_id) VALUES (gen_random_uuid(), pg_temp.uid('dani'));
SELECT pg_temp.check('a gift may be saved without name, price or link (required fields are a setting)', (SELECT count(*) FROM gifts WHERE owner_id = pg_temp.uid('dani') AND name IS NULL) = 1);
SELECT pg_temp.check('one deployment seed row', (SELECT count(*) FROM deployment) = 1);

-- v8: usernames with digits; unique e-mail only when present (accounts without e-mail are allowed, several of them)
INSERT INTO users (id, public_id, username, email, password_hash, role, status) VALUES
 (gen_random_uuid(), 'a00000000007', 'fran2026', NULL, '$2b$10$abcdefghijklmnopqrstuuR6dJmCh1mYV1b0b1b1b1b1b1b1b1b1a', 'user', 'active'),
 (gen_random_uuid(), 'a00000000008', '7.gabi', NULL, '$2b$10$abcdefghijklmnopqrstuuR6dJmCh1mYV1b0b1b1b1b1b1b1b1b1a', 'user', 'active');
INSERT INTO user_profiles (user_id) SELECT id FROM users WHERE username IN ('fran2026', '7.gabi');
INSERT INTO user_settings (user_id) SELECT id FROM users WHERE username IN ('fran2026', '7.gabi');
SELECT pg_temp.rejects('usernames never end with a separator', $$INSERT INTO users (id, public_id, username, password_hash, role, status) VALUES (gen_random_uuid(), 'a00000000009', 'hugo_', '$2b$10$abcdefghijklmnopqrstuuR6dJmCh1mYV1b0b1b1b1b1b1b1b1b1a', 'user', 'active')$$);
SELECT pg_temp.rejects('usernames have no double separators', $$INSERT INTO users (id, public_id, username, password_hash, role, status) VALUES (gen_random_uuid(), 'a00000000009', 'hu..go', '$2b$10$abcdefghijklmnopqrstuuR6dJmCh1mYV1b0b1b1b1b1b1b1b1b1a', 'user', 'active')$$);
SELECT pg_temp.rejects('e-mails are unique', $$INSERT INTO users (id, public_id, username, email, password_hash, role, status) VALUES (gen_random_uuid(), 'a00000000009', 'hugo', 'beto@example.com', '$2b$10$abcdefghijklmnopqrstuuR6dJmCh1mYV1b0b1b1b1b1b1b1b1b1a', 'user', 'active')$$);
SELECT pg_temp.rejects('usernames are unique', $$INSERT INTO users (id, public_id, username, password_hash, role, status) VALUES (gen_random_uuid(), 'a00000000009', 'fran2026', '$2b$10$abcdefghijklmnopqrstuuR6dJmCh1mYV1b0b1b1b1b1b1b1b1b1a', 'user', 'active')$$);
INSERT INTO users (id, public_id, username, email, password_hash, role, status) VALUES (gen_random_uuid(), 'a0000000000a', 'hugo', NULL, '$2b$10$abcdefghijklmnopqrstuuR6dJmCh1mYV1b0b1b1b1b1b1b1b1b1a', 'user', 'active');
SELECT pg_temp.check('several accounts may have no e-mail', (SELECT count(*) FROM users WHERE email IS NULL) >= 3);

-- v8: a claimed gift its owner removed is only withdrawn; releasing it deletes it (photo marked unused)
INSERT INTO images (id, user_id, kind, width, height, bytes, in_use) VALUES ('photo-withdrawn-0001', pg_temp.uid('fran2026'), 'gift', 10, 10, 10, true);
INSERT INTO gifts (id, owner_id, name, price, photo_id) VALUES (gen_random_uuid(), pg_temp.uid('fran2026'), 'Bufanda', 9000, 'photo-withdrawn-0001');
INSERT INTO gift_reservations (gift_id, reserver_id) SELECT id, pg_temp.uid('7.gabi') FROM gifts WHERE name = 'Bufanda';
UPDATE gifts SET withdrawn_at = now() WHERE name = 'Bufanda';
SELECT pg_temp.check('a withdrawn gift stays while claimed', (SELECT count(*) FROM gifts WHERE name = 'Bufanda') = 1);
DELETE FROM gift_reservations WHERE gift_id = (SELECT id FROM gifts WHERE name = 'Bufanda');
SELECT pg_temp.check('releasing a withdrawn gift deletes it', (SELECT count(*) FROM gifts WHERE name = 'Bufanda') = 0);
SELECT pg_temp.check('its photo is left for the cleanup job', (SELECT NOT in_use FROM images WHERE id = 'photo-withdrawn-0001'));
SELECT pg_temp.check('releasing a normal gift keeps it', (SELECT count(*) FROM gifts WHERE name = 'Consola') = 1);

-- v8: gift-owner notices and reminders
INSERT INTO notifications (user_id, kind, gift_name) VALUES (pg_temp.uid('beto'), 'gift_changed', 'Consola'), (pg_temp.uid('beto'), 'gift_withdrawn', NULL);
INSERT INTO notifications (user_id, kind, reason) VALUES (pg_temp.uid('ana'), 'options_reminder', '25');
SELECT pg_temp.rejects('unknown notification kinds are refused', $$INSERT INTO notifications (user_id, kind) VALUES (pg_temp.uid('ana'), 'spam')$$);
UPDATE user_settings SET max_gift_options = 5 WHERE user_id = pg_temp.uid('ana');
SELECT pg_temp.rejects('the personal maximum is 1–99', $$UPDATE user_settings SET max_gift_options = 0 WHERE user_id = pg_temp.uid('ana')$$);
SELECT pg_temp.check('the account view carries the personal maximum', (SELECT max_gift_options = 5 FROM account_details WHERE username = 'ana'));
INSERT INTO reminder_notices_seen (user_id, season, stage_id, notice) VALUES (pg_temp.uid('ana'), 2026, 'd25', 'notification');
INSERT INTO reminder_notices_seen (user_id, season, stage_id, notice) VALUES (pg_temp.uid('ana'), 2026, 'd25', 'notification') ON CONFLICT (user_id, season, stage_id, notice) DO NOTHING;
SELECT pg_temp.check('a notice is remembered once per stage and season', (SELECT count(*) FROM reminder_notices_seen) = 1);
SELECT pg_temp.rejects('the warning is never stored as seen', $$INSERT INTO reminder_notices_seen (user_id, season, stage_id, notice) VALUES (pg_temp.uid('ana'), 2026, 'd5', 'warning')$$);

-- v8: currency conversion keeps "no price" as no price (GREATEST/LEAST would turn NULL into 1)
UPDATE gifts SET price = GREATEST(1, LEAST(999999999999, ROUND(price::numeric * 0.0011::numeric)))::bigint WHERE price IS NOT NULL;
SELECT pg_temp.check('priceless gifts stay priceless after a conversion', (SELECT price IS NULL FROM gifts WHERE owner_id = pg_temp.uid('dani')));
SELECT pg_temp.check('prices are rounded and never below 1', (SELECT bool_and(price >= 1) FROM gifts WHERE price IS NOT NULL));
SELECT pg_temp.check('setup completion is written once', (SELECT count(*) = 0 FROM settings WHERE key = 'setup_completed_at'));
INSERT INTO settings (key, value) VALUES ('setup_completed_at', to_jsonb(now()::text)) ON CONFLICT (key) DO NOTHING;
INSERT INTO settings (key, value) VALUES ('setup_completed_at', '"later"') ON CONFLICT (key) DO NOTHING;
SELECT pg_temp.check('the first setup instant is kept', (SELECT value <> '"later"' FROM settings WHERE key = 'setup_completed_at'));

-- v9: money gifts (a range; one pledge per giver, never reserved, never taken away from the others)
SELECT pg_temp.rejects('an item has no money range', $$INSERT INTO gifts (id, owner_id, name, amount_min, amount_max) VALUES (gen_random_uuid(), pg_temp.uid('fran2026'), 'Mal', 0, 10)$$);
SELECT pg_temp.rejects('money needs its range', $$INSERT INTO gifts (id, owner_id, kind, name) VALUES (gen_random_uuid(), pg_temp.uid('fran2026'), 'money', 'Mal')$$);
SELECT pg_temp.rejects('money has no price', $$INSERT INTO gifts (id, owner_id, kind, name, price, amount_min, amount_max) VALUES (gen_random_uuid(), pg_temp.uid('fran2026'), 'money', 'Mal', 5, 0, 10)$$);
SELECT pg_temp.rejects('the minimum is never above the maximum', $$INSERT INTO gifts (id, owner_id, kind, name, amount_min, amount_max) VALUES (gen_random_uuid(), pg_temp.uid('fran2026'), 'money', 'Mal', 20, 10)$$);
INSERT INTO gifts (id, owner_id, kind, name, amount_min, amount_max) VALUES (gen_random_uuid(), pg_temp.uid('fran2026'), 'money', 'Viaje', 0, 60000);
INSERT INTO money_pledges (gift_id, giver_id, amount) SELECT id, pg_temp.uid('7.gabi'), 45000 FROM gifts WHERE name = 'Viaje';
INSERT INTO money_pledges (gift_id, giver_id, amount) SELECT id, pg_temp.uid('hugo'), 60000 FROM gifts WHERE name = 'Viaje';
SELECT pg_temp.check('several people pledge to the same money gift', (SELECT count(*) = 2 FROM money_pledges pledge JOIN gifts gift ON gift.id = pledge.gift_id WHERE gift.name = 'Viaje'));
SELECT pg_temp.check('the range never shrinks with the pledges', (SELECT amount_min = 0 AND amount_max = 60000 FROM gifts WHERE name = 'Viaje'));
UPDATE money_pledges SET amount = 50000 WHERE giver_id = pg_temp.uid('hugo');
-- v17: a pledge may go over the maximum (the page asks to confirm), never under the minimum
UPDATE money_pledges SET amount = 60001 WHERE giver_id = pg_temp.uid('hugo');
SELECT pg_temp.check('a pledge may go over the maximum', (SELECT amount = 60001 FROM money_pledges WHERE giver_id = pg_temp.uid('hugo')));
UPDATE gifts SET amount_min = 100 WHERE name = 'Viaje';
SELECT pg_temp.rejects('a pledge never goes under the minimum', $$UPDATE money_pledges SET amount = 99 WHERE giver_id = pg_temp.uid('hugo')$$);
UPDATE gifts SET amount_min = 0 WHERE name = 'Viaje';
SELECT pg_temp.rejects('one pledge per giver', $$INSERT INTO money_pledges (gift_id, giver_id, amount) SELECT id, pg_temp.uid('7.gabi'), 1 FROM gifts WHERE name = 'Viaje'$$);
SELECT pg_temp.rejects('nobody pledges to their own gift', $$INSERT INTO money_pledges (gift_id, giver_id, amount) SELECT id, pg_temp.uid('fran2026'), 1 FROM gifts WHERE name = 'Viaje'$$);
SELECT pg_temp.rejects('money is never reserved', $$INSERT INTO gift_reservations (gift_id, reserver_id) SELECT id, pg_temp.uid('ana') FROM gifts WHERE name = 'Viaje'$$);
SELECT pg_temp.rejects('items take no pledges', $$INSERT INTO money_pledges (gift_id, giver_id, amount) SELECT id, pg_temp.uid('ana'), 1 FROM gifts WHERE name = 'Consola'$$);
DELETE FROM money_pledges WHERE giver_id = pg_temp.uid('hugo');
SELECT pg_temp.check('releasing removes only that pledge', (SELECT count(*) = 1 FROM money_pledges pledge JOIN gifts gift ON gift.id = pledge.gift_id WHERE gift.name = 'Viaje'));
UPDATE gifts SET withdrawn_at = now() WHERE name = 'Viaje';
SELECT pg_temp.rejects('a withdrawn money gift takes no new pledges', $$INSERT INTO money_pledges (gift_id, giver_id, amount) SELECT id, pg_temp.uid('hugo'), 10 FROM gifts WHERE name = 'Viaje'$$);
DELETE FROM money_pledges WHERE giver_id = pg_temp.uid('7.gabi');
SELECT pg_temp.check('a withdrawn money gift goes away with its last pledge', (SELECT count(*) = 0 FROM gifts WHERE name = 'Viaje'));

-- v14: units (one row per giver; never more units than the gift has; taking more adds to the same row)
INSERT INTO gifts (id, owner_id, name, quantity, partial_ok) VALUES (gen_random_uuid(), pg_temp.uid('fran2026'), 'Copas', 5, true);
INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('7.gabi'), 1 FROM gifts WHERE name = 'Copas';
INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('hugo'), 2 FROM gifts WHERE name = 'Copas';
SELECT pg_temp.rejects('never more units than are left', $$INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('ana'), 3 FROM gifts WHERE name = 'Copas'$$);
SELECT pg_temp.rejects('a reservation never grows past the units left', $$UPDATE gift_reservations SET quantity = 5 WHERE reserver_id = pg_temp.uid('hugo') AND gift_id = (SELECT id FROM gifts WHERE name = 'Copas')$$);
INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('ana'), 2 FROM gifts WHERE name = 'Copas';
SELECT pg_temp.rejects('one row per gift and giver', $$INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('ana'), 1 FROM gifts WHERE name = 'Copas'$$);
SELECT pg_temp.rejects('the units never drop below what was taken', $$UPDATE gifts SET quantity = 4 WHERE name = 'Copas'$$);
SELECT pg_temp.rejects('a gift keeps its kind', $$UPDATE gifts SET kind = 'giftcard', amount_min = 0, amount_max = 10, price = NULL WHERE name = 'Copas'$$);
DELETE FROM gift_reservations WHERE reserver_id = pg_temp.uid('7.gabi') AND gift_id = (SELECT id FROM gifts WHERE name = 'Copas');
DELETE FROM gift_reservations WHERE reserver_id = pg_temp.uid('hugo') AND gift_id = (SELECT id FROM gifts WHERE name = 'Copas');
UPDATE gift_reservations SET quantity = 5 WHERE reserver_id = pg_temp.uid('ana') AND gift_id = (SELECT id FROM gifts WHERE name = 'Copas');
SELECT pg_temp.check('released units are free for the others (2 + 3 = 5 for one giver)', (SELECT r.quantity = 5 FROM gift_reservations r JOIN gifts g ON g.id = r.gift_id WHERE g.name = 'Copas'));
UPDATE gifts SET quantity = 6 WHERE name = 'Copas';
SELECT pg_temp.rejects('money and gift cards are one unit', $$INSERT INTO gifts (id, owner_id, kind, quantity, amount_min, amount_max) VALUES (gen_random_uuid(), pg_temp.uid('fran2026'), 'giftcard', 2, 0, 10)$$);
SELECT pg_temp.rejects('money has no shop, link or category', $$INSERT INTO gifts (id, owner_id, kind, store, amount_min, amount_max) VALUES (gen_random_uuid(), pg_temp.uid('fran2026'), 'money', 'Banco', 0, 10)$$);

-- v14: gift cards (a range, claimed once for an amount inside it; the amount is checked when it is set)
INSERT INTO gifts (id, owner_id, kind, store, amount_min, amount_max) VALUES (gen_random_uuid(), pg_temp.uid('fran2026'), 'giftcard', 'Librería', 10000, 30000);
SELECT pg_temp.rejects('a gift card needs an amount', $$INSERT INTO gift_reservations (gift_id, reserver_id) SELECT id, pg_temp.uid('ana') FROM gifts WHERE store = 'Librería'$$);
SELECT pg_temp.rejects('the amount reaches the minimum', $$INSERT INTO gift_reservations (gift_id, reserver_id, amount) SELECT id, pg_temp.uid('ana'), 9999 FROM gifts WHERE store = 'Librería'$$);
INSERT INTO gift_reservations (gift_id, reserver_id, amount) SELECT id, pg_temp.uid('ana'), 25000 FROM gifts WHERE store = 'Librería';
SELECT pg_temp.rejects('a gift card is claimed once', $$INSERT INTO gift_reservations (gift_id, reserver_id, amount) SELECT id, pg_temp.uid('7.gabi'), 20000 FROM gifts WHERE store = 'Librería'$$);
UPDATE gifts SET amount_max = 20000, amount_min = 0 WHERE store = 'Librería';
UPDATE gift_reservations SET status = 'purchased' WHERE reserver_id = pg_temp.uid('ana') AND amount = 25000;
SELECT pg_temp.check('a later range change keeps the amount already chosen', (SELECT amount = 25000 FROM gift_reservations WHERE status = 'purchased' AND reserver_id = pg_temp.uid('ana') AND amount IS NOT NULL));
SELECT pg_temp.rejects('only gift cards carry an amount', $$UPDATE gift_reservations SET amount = 5 WHERE reserver_id = pg_temp.uid('ana') AND gift_id = (SELECT id FROM gifts WHERE name = 'Copas')$$);

-- v15: option groups (a handbag in green, red, blue or brown; x3 in total among the options)
INSERT INTO gift_groups (id, owner_id, name, quantity, partial_ok) VALUES (gen_random_uuid(), pg_temp.uid('fran2026'), 'Cartera', 3, true);
INSERT INTO gifts (id, owner_id, name, group_id) SELECT gen_random_uuid(), pg_temp.uid('fran2026'), color, (SELECT id FROM gift_groups WHERE name = 'Cartera')
  FROM unnest(ARRAY['Cartera verde', 'Cartera roja', 'Cartera azul', 'Cartera café']) AS color;
SELECT pg_temp.rejects('an option is an item with one unit (the units are the group''s)', $$INSERT INTO gifts (id, owner_id, name, quantity, group_id) SELECT gen_random_uuid(), pg_temp.uid('fran2026'), 'Cartera x2', 2, id FROM gift_groups WHERE name = 'Cartera'$$);
SELECT pg_temp.rejects('money is never an option', $$INSERT INTO gifts (id, owner_id, kind, amount_min, amount_max, group_id) SELECT gen_random_uuid(), pg_temp.uid('fran2026'), 'money', 0, 10, id FROM gift_groups WHERE name = 'Cartera'$$);
SELECT pg_temp.rejects('an option belongs to a group of its owner', $$INSERT INTO gifts (id, owner_id, name, group_id) SELECT gen_random_uuid(), pg_temp.uid('ana'), 'Ajena', id FROM gift_groups WHERE name = 'Cartera'$$);
INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('7.gabi'), 1 FROM gifts WHERE name = 'Cartera roja';
INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('7.gabi'), 1 FROM gifts WHERE name = 'Cartera verde';
SELECT pg_temp.rejects('never more units than the group has left (counting every option)', $$INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('ana'), 2 FROM gifts WHERE name = 'Cartera roja'$$);
INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('ana'), 1 FROM gifts WHERE name = 'Cartera roja';
SELECT pg_temp.check('the group is complete: 1 red + 1 green + 1 red', (SELECT sum(r.quantity) = 3 FROM gift_reservations r JOIN gifts g ON g.id = r.gift_id WHERE g.group_id = (SELECT id FROM gift_groups WHERE name = 'Cartera')));
SELECT pg_temp.rejects('a complete group takes nothing more', $$INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('ana'), 1 FROM gifts WHERE name = 'Cartera azul'$$);
SELECT pg_temp.rejects('the group''s units never drop below what was taken', $$UPDATE gift_groups SET quantity = 2 WHERE name = 'Cartera'$$);
SELECT pg_temp.rejects('an option with givers stays in its group', $$UPDATE gifts SET group_id = NULL WHERE name = 'Cartera roja'$$);
UPDATE gifts SET group_id = NULL WHERE name = 'Cartera café';
SELECT pg_temp.check('an option nobody took can leave its group', (SELECT group_id IS NULL FROM gifts WHERE name = 'Cartera café'));
INSERT INTO gift_groups (id, owner_id, name) VALUES (gen_random_uuid(), pg_temp.uid('fran2026'), 'Vacío');
INSERT INTO gifts (id, owner_id, name, group_id) SELECT gen_random_uuid(), pg_temp.uid('fran2026'), 'Única opción', id FROM gift_groups WHERE name = 'Vacío';
DELETE FROM gifts WHERE name = 'Única opción';
SELECT pg_temp.check('a group without options is gone', NOT EXISTS (SELECT 1 FROM gift_groups WHERE name = 'Vacío'));
-- Blocking a giver holds their option; unblocking restores it only while the group has room
UPDATE users SET status = 'blocked' WHERE username = 'ana';
INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('7.gabi'), 1 FROM gifts WHERE name = 'Cartera azul';
UPDATE users SET status = 'active' WHERE username = 'ana';
SELECT pg_temp.check('an option held while blocked is not restored over the group''s units', (SELECT sum(r.quantity) = 3 FROM gift_reservations r JOIN gifts g ON g.id = r.gift_id WHERE g.group_id = (SELECT id FROM gift_groups WHERE name = 'Cartera')) AND NOT EXISTS (SELECT 1 FROM gift_reservations r JOIN gifts g ON g.id = r.gift_id WHERE g.name LIKE 'Cartera%' AND r.reserver_id = pg_temp.uid('ana')));
DELETE FROM gift_reservations WHERE reserver_id = pg_temp.uid('7.gabi') AND gift_id = (SELECT id FROM gifts WHERE name = 'Cartera azul');
INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('ana'), 1 FROM gifts WHERE name = 'Cartera roja';

-- v9: extra gifts may point at a member (kept by name if the member leaves)
INSERT INTO extra_gifts (id, user_id, recipient_user_id, recipient, name) VALUES (gen_random_uuid(), pg_temp.uid('7.gabi'), pg_temp.uid('hugo'), 'Hugo', 'Libro');
DELETE FROM users WHERE username = 'hugo';
SELECT pg_temp.check('an extra gift for a member who left keeps the name', (SELECT recipient_user_id IS NULL AND recipient = 'Hugo' FROM extra_gifts WHERE name = 'Libro'));

-- v10: the season rollover takes claimed things as given (same statements as server/modules/season/season-rollover-repository.ts)
INSERT INTO gifts (id, owner_id, kind, name) VALUES (gen_random_uuid(), pg_temp.uid('fran2026'), 'item', 'Reservado'), (gen_random_uuid(), pg_temp.uid('fran2026'), 'item', 'Libre');
INSERT INTO gifts (id, owner_id, kind, name, amount_min, amount_max) VALUES (gen_random_uuid(), pg_temp.uid('fran2026'), 'money', 'Aporte', 0, 1000), (gen_random_uuid(), pg_temp.uid('fran2026'), 'money', 'Sin aportes', 0, 1000);
INSERT INTO gift_reservations (gift_id, reserver_id) SELECT id, pg_temp.uid('7.gabi') FROM gifts WHERE name = 'Reservado';
INSERT INTO money_pledges (gift_id, giver_id, amount) SELECT id, pg_temp.uid('7.gabi'), 500 FROM gifts WHERE name = 'Aporte';
INSERT INTO extra_gifts (id, user_id, recipient, name, status) VALUES (gen_random_uuid(), pg_temp.uid('7.gabi'), 'Tía', 'Idea', 'idea'), (gen_random_uuid(), pg_temp.uid('7.gabi'), 'Tía', 'Comprado', 'purchased');
INSERT INTO gifts (id, owner_id, kind, name, quantity) VALUES (gen_random_uuid(), pg_temp.uid('fran2026'), 'item', 'Vasos', 6);
INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('7.gabi'), 4 FROM gifts WHERE name = 'Vasos';
INSERT INTO gift_groups (id, owner_id, name, quantity) VALUES (gen_random_uuid(), pg_temp.uid('fran2026'), 'Bufandas', 3);
INSERT INTO gifts (id, owner_id, name, group_id) SELECT gen_random_uuid(), pg_temp.uid('fran2026'), option, (SELECT id FROM gift_groups WHERE name = 'Bufandas')
  FROM unnest(ARRAY['Bufanda gris', 'Bufanda negra']) AS option;
INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('7.gabi'), 2 FROM gifts WHERE name = 'Bufanda gris';
UPDATE images SET in_use = false
 WHERE id IN (SELECT gift.photo_id FROM gifts gift
               WHERE gift.photo_id IS NOT NULL
                 AND ((gift.group_id IS NULL AND (SELECT COALESCE(SUM(reservation.quantity), 0) FROM gift_reservations reservation
                                                   WHERE reservation.gift_id = gift.id) >= gift.quantity)
                      OR gift.group_id IN (SELECT grp.id FROM gift_groups grp
                                            WHERE grp.quantity <= (SELECT COALESCE(SUM(reservation.quantity), 0) FROM gift_reservations reservation
                                                                     JOIN gifts option ON option.id = reservation.gift_id WHERE option.group_id = grp.id))
                      OR EXISTS (SELECT 1 FROM money_pledges pledge WHERE pledge.gift_id = gift.id))
              UNION
              SELECT extra.photo_id FROM extra_gifts extra WHERE extra.photo_id IS NOT NULL AND extra.status <> 'idea');
CREATE TEMP TABLE partial_gifts AS
  SELECT gift.id, SUM(reservation.quantity)::int AS taken FROM gifts gift JOIN gift_reservations reservation ON reservation.gift_id = gift.id
   WHERE gift.group_id IS NULL GROUP BY gift.id HAVING SUM(reservation.quantity) < gift.quantity;
DELETE FROM gift_reservations WHERE gift_id = ANY(ARRAY(SELECT id FROM partial_gifts));
UPDATE gifts gift SET quantity = gift.quantity - part.taken
  FROM unnest(ARRAY(SELECT id FROM partial_gifts), ARRAY(SELECT taken FROM partial_gifts)) AS part(id, taken) WHERE gift.id = part.id;
CREATE TEMP TABLE partial_groups AS
  SELECT grp.id, taken.units::int AS taken FROM gift_groups grp
    JOIN (SELECT option.group_id, SUM(reservation.quantity) AS units FROM gift_reservations reservation
            JOIN gifts option ON option.id = reservation.gift_id GROUP BY option.group_id) taken ON taken.group_id = grp.id
   WHERE taken.units < grp.quantity;
DELETE FROM gift_reservations WHERE gift_id IN (SELECT id FROM gifts WHERE group_id = ANY(ARRAY(SELECT id FROM partial_groups)));
UPDATE gift_groups grp SET quantity = grp.quantity - part.taken
  FROM unnest(ARRAY(SELECT id FROM partial_groups), ARRAY(SELECT taken FROM partial_groups)) AS part(id, taken) WHERE grp.id = part.id;
DELETE FROM gifts gift
 WHERE EXISTS (SELECT 1 FROM gift_reservations reservation WHERE reservation.gift_id = gift.id)
    OR gift.group_id IN (SELECT option.group_id FROM gifts option JOIN gift_reservations reservation ON reservation.gift_id = option.id);
DELETE FROM gifts gift WHERE gift.kind = 'money' AND EXISTS (SELECT 1 FROM money_pledges pledge WHERE pledge.gift_id = gift.id);
DELETE FROM extra_gifts WHERE status <> 'idea';
SELECT pg_temp.check('rollover: reserved items and pledged money are gone for both sides', NOT EXISTS (SELECT 1 FROM gifts WHERE name IN ('Reservado', 'Aporte')) AND NOT EXISTS (SELECT 1 FROM money_pledges pledge JOIN users giver ON giver.id = pledge.giver_id WHERE giver.username = '7.gabi'));
SELECT pg_temp.check('rollover: free items and money without pledges stay', (SELECT count(*) = 2 FROM gifts WHERE name IN ('Libre', 'Sin aportes')));
SELECT pg_temp.check('rollover: an item with units still free keeps only those, unclaimed', (SELECT quantity = 2 FROM gifts WHERE name = 'Vasos') AND NOT EXISTS (SELECT 1 FROM gift_reservations reservation JOIN gifts gift ON gift.id = reservation.gift_id WHERE gift.name = 'Vasos'));
SELECT pg_temp.check('rollover: a complete group goes with every option, the ones nobody chose too', NOT EXISTS (SELECT 1 FROM gifts WHERE name LIKE 'Cartera %' AND group_id IS NOT NULL) AND NOT EXISTS (SELECT 1 FROM gift_groups WHERE name = 'Cartera'));
SELECT pg_temp.check('rollover: a group with units still free keeps them and every option, unclaimed', (SELECT quantity = 1 FROM gift_groups WHERE name = 'Bufandas') AND (SELECT count(*) = 2 FROM gifts WHERE name LIKE 'Bufanda %') AND NOT EXISTS (SELECT 1 FROM gift_reservations r JOIN gifts g ON g.id = r.gift_id WHERE g.name LIKE 'Bufanda %'));
SELECT pg_temp.check('rollover: extra gifts past the idea stage are gone, ideas stay', (SELECT array_agg(name) = ARRAY['Idea'] FROM extra_gifts WHERE recipient = 'Tía'));

-- v11: the database cleans hidden characters itself (last layer of sanitising)
INSERT INTO gifts (id, owner_id, kind, name, notes) VALUES (gen_random_uuid(), pg_temp.uid('fran2026'), 'item', E'Lib\u202Ero\u200B', E'Linea 1\nLinea\u0007 2');
SELECT pg_temp.check('hidden and control characters never reach a row, line breaks stay', (SELECT notes = E'Linea 1\nLinea 2' FROM gifts WHERE name = 'Libro' AND owner_id = pg_temp.uid('fran2026')));
UPDATE gifts SET name = E'Libro\uFEFF' WHERE name = 'Libro' AND owner_id = pg_temp.uid('fran2026');
SELECT pg_temp.check('updates are cleaned too', EXISTS (SELECT 1 FROM gifts WHERE name = 'Libro' AND owner_id = pg_temp.uid('fran2026')));
UPDATE user_profiles SET nickname = E'Jose\u0301' WHERE user_id = pg_temp.uid('fran2026');
SELECT pg_temp.check('composed text is stored as NFC', (SELECT nickname = E'Jos\u00E9' FROM user_profiles WHERE user_id = pg_temp.uid('fran2026')));

-- v13: Web Push subscriptions (only https endpoints, one row per endpoint, gone with the account)
INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth) VALUES (gen_random_uuid(), pg_temp.uid('fran2026'), 'https://push.example/abc', repeat('B', 87), repeat('a', 22));
SELECT pg_temp.rejects('a push endpoint is https', $$INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth) VALUES (gen_random_uuid(), pg_temp.uid('7.gabi'), 'http://push.example/x', repeat('B', 87), repeat('a', 22))$$);
SELECT pg_temp.rejects('an endpoint is subscribed once', $$INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth) VALUES (gen_random_uuid(), pg_temp.uid('7.gabi'), 'https://push.example/abc', repeat('B', 87), repeat('a', 22))$$);
SELECT pg_temp.rejects('push keys keep their format', $$INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth) VALUES (gen_random_uuid(), pg_temp.uid('7.gabi'), 'https://push.example/def', 'short', repeat('a', 22))$$);
SELECT pg_temp.check('new notifications wait to be pushed and announce themselves', EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'notifications_announce') AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'pushed_at'));
-- v16: a gift card may have a category; the pictures of money and gift cards are drawn by the server (gift_art)
INSERT INTO gifts (id, owner_id, kind, store, url, amount_min, amount_max, category_id) VALUES ('16000000-0000-4000-8000-000000000001', pg_temp.uid('fran2026'), 'giftcard', 'Paris', 'https://www.paris.cl/', 0, 20000, (SELECT min(id) FROM categories));
SELECT pg_temp.check('a gift card may have a category', EXISTS (SELECT 1 FROM gifts WHERE store = 'Paris' AND category_id IS NOT NULL));
SELECT pg_temp.rejects('a gift card has no variant', $$UPDATE gifts SET variant = 'Azul' WHERE id = '16000000-0000-4000-8000-000000000001'$$);
INSERT INTO gift_art (gift_id, brand_url, brand_outcome, brand, drawn_from, queued_at) VALUES ('16000000-0000-4000-8000-000000000001', 'https://www.paris.cl/', 'found', '{"name":"Paris","palette":["#006dff"],"baseColor":"#036eff"}', 'brand:3d039e5b9a1c2f4e5d6c7b8a9f0e1d2c', now());
SELECT pg_temp.rejects('a site outcome is one of the known ones', $$UPDATE gift_art SET brand_outcome = 'maybe' WHERE gift_id = '16000000-0000-4000-8000-000000000001'$$);
SELECT pg_temp.rejects('a drawing fingerprint keeps its format', $$UPDATE gift_art SET drawn_from = 'brand:<script>' WHERE gift_id = '16000000-0000-4000-8000-000000000001'$$);
SELECT pg_temp.rejects('a picture belongs to an existing gift', $$INSERT INTO gift_art (gift_id) VALUES (gen_random_uuid())$$);
INSERT INTO brand_logos (slug, source_url, logo) VALUES ('falabella', 'https://www.falabella.com/logo.png', '\x89504e47');
SELECT pg_temp.rejects('a catalog company is named by its slug', $$INSERT INTO brand_logos (slug) VALUES ('Fala bella!')$$);
SELECT pg_temp.check('one shared logo per catalog company', (SELECT count(*) = 1 FROM brand_logos WHERE slug = 'falabella'));
SELECT pg_temp.check('sessions without "keep me signed in" can be closing', EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sessions' AND column_name = 'closing_at'));
DELETE FROM gifts WHERE id = '16000000-0000-4000-8000-000000000001';
SELECT pg_temp.check('a gift picture''s record goes with its gift', NOT EXISTS (SELECT 1 FROM gift_art WHERE gift_id = '16000000-0000-4000-8000-000000000001'));
DELETE FROM users WHERE username = 'fran2026';
SELECT pg_temp.check('push subscriptions go with their account', NOT EXISTS (SELECT 1 FROM push_subscriptions WHERE endpoint = 'https://push.example/abc'));
-- v16.1: files of the store nobody else points at (shared drawings, published copies of the log)
INSERT INTO store_files (bucket, key, purpose, label, bytes, expires_at) VALUES ('app', '_logs/3f2b8c1e-9a4d-4c7b-8e21-5d6f7a8b9c0d.log', 'log', 'lista.log', 1024, now() + interval '1 day');
INSERT INTO store_files (bucket, key, purpose, label, bytes) VALUES ('gifts', '_art/money-0123456789abcdef.webp', 'art', 'money', 50000);
SELECT pg_temp.rejects('a copy of the log always expires', $$INSERT INTO store_files (bucket, key, purpose, bytes) VALUES ('app', '_logs/00000000-0000-4000-8000-000000000001.log', 'log', 1)$$);
SELECT pg_temp.rejects('a copy of the log lives in the app bucket', $$INSERT INTO store_files (bucket, key, purpose, bytes, expires_at) VALUES ('gifts', '_logs/00000000-0000-4000-8000-000000000002.log', 'log', 1, now() + interval '1 day')$$);
SELECT pg_temp.rejects('a store file names one of the four buckets', $$INSERT INTO store_files (bucket, key, purpose, bytes) VALUES ('other', '_art/money-1123456789abcdef.webp', 'art', 1)$$);
SELECT pg_temp.rejects('a store key never climbs out of its folder', $$INSERT INTO store_files (bucket, key, purpose, bytes) VALUES ('gifts', '_art/../keys/secret.webp', 'art', 1)$$);
SELECT pg_temp.rejects('a store file has a known purpose', $$INSERT INTO store_files (bucket, key, purpose, bytes) VALUES ('app', '_tmp/anything.bin', 'temp', 1)$$);
SELECT pg_temp.check('a store key is recorded once', (SELECT count(*) = 2 FROM store_files));
-- v16.3: a price with discount (an item's offer at its link) and up to 6 more photos per item
INSERT INTO gifts (id, owner_id, name, price, url, sale_price) VALUES ('16300000-0000-4000-8000-000000000001', pg_temp.uid('dani'), 'Mochila', 50000, 'https://tienda.example/mochila', 39990);
SELECT pg_temp.rejects('a price with discount needs the link', $$UPDATE gifts SET url = NULL WHERE id = '16300000-0000-4000-8000-000000000001'$$);
SELECT pg_temp.rejects('a price with discount stays below the price', $$UPDATE gifts SET sale_price = 50000 WHERE id = '16300000-0000-4000-8000-000000000001'$$);
SELECT pg_temp.rejects('a price with discount needs the price', $$UPDATE gifts SET price = NULL WHERE id = '16300000-0000-4000-8000-000000000001'$$);
SELECT pg_temp.rejects('money has no price with discount', $$INSERT INTO gifts (id, owner_id, kind, amount_min, amount_max, sale_price) VALUES (gen_random_uuid(), pg_temp.uid('dani'), 'money', 0, 1000, 10)$$);
INSERT INTO images (id, user_id, kind, width, height, bytes, in_use) VALUES
  ('photo-main-163-0001', pg_temp.uid('dani'), 'gift', 10, 10, 10, true),
  ('photo-more-163-0002', pg_temp.uid('dani'), 'gift', 10, 10, 10, true),
  ('photo-more-163-0003', pg_temp.uid('dani'), 'gift', 10, 10, 10, true);
UPDATE gifts SET photo_id = 'photo-main-163-0001' WHERE id = '16300000-0000-4000-8000-000000000001';
INSERT INTO gift_photos (gift_id, image_id, position) VALUES ('16300000-0000-4000-8000-000000000001', 'photo-more-163-0002', 1), ('16300000-0000-4000-8000-000000000001', 'photo-more-163-0003', 2);
SELECT pg_temp.rejects('a photo belongs to one gift once', $$INSERT INTO gift_photos (gift_id, image_id, position) VALUES ('16300000-0000-4000-8000-000000000001', 'photo-more-163-0002', 3)$$);
SELECT pg_temp.rejects('at most 6 more photos (7 with the main one)', $$INSERT INTO gift_photos (gift_id, image_id, position) VALUES ('16300000-0000-4000-8000-000000000001', 'photo-main-163-0001', 7)$$);
SELECT pg_temp.rejects('one photo per place', $$INSERT INTO gift_photos (gift_id, image_id, position) VALUES ('16300000-0000-4000-8000-000000000001', 'photo-main-163-0001', 2)$$);
DELETE FROM gift_photos WHERE image_id = 'photo-more-163-0003';
SELECT pg_temp.check('a photo taken out of a gift is released for clean-up', NOT (SELECT in_use FROM images WHERE id = 'photo-more-163-0003'));
DELETE FROM gifts WHERE id = '16300000-0000-4000-8000-000000000001';
SELECT pg_temp.check('the other photos go with their gift and are released', NOT EXISTS (SELECT 1 FROM gift_photos WHERE gift_id = '16300000-0000-4000-8000-000000000001') AND NOT (SELECT in_use FROM images WHERE id = 'photo-more-163-0002'));
-- v16.3.2: another place to find an item (a link and a shop, both optional)
INSERT INTO gifts (id, owner_id, name, url, store, alt_url, alt_store) VALUES ('16320000-0000-4000-8000-000000000001', pg_temp.uid('dani'), 'Lámpara', 'https://a.example/l', 'Tienda A', 'https://b.example/l', 'Tienda B');
INSERT INTO gifts (id, owner_id, name, alt_store) VALUES ('16320000-0000-4000-8000-000000000002', pg_temp.uid('dani'), 'Taza', 'Solo la otra tienda');
SELECT pg_temp.rejects('the other link is a web address', $$UPDATE gifts SET alt_url = 'javascript:alert(1)' WHERE id = '16320000-0000-4000-8000-000000000001'$$);
SELECT pg_temp.rejects('the other shop has a short name', $$UPDATE gifts SET alt_store = repeat('x', 81) WHERE id = '16320000-0000-4000-8000-000000000001'$$);
SELECT pg_temp.rejects('money has no other shop', $$INSERT INTO gifts (id, owner_id, kind, amount_min, amount_max, alt_store) VALUES (gen_random_uuid(), pg_temp.uid('dani'), 'money', 0, 1000, 'X')$$);
SELECT pg_temp.check('another place is kept beside the main one', (SELECT alt_store FROM gifts WHERE id = '16320000-0000-4000-8000-000000000001') = 'Tienda B');
DELETE FROM gifts WHERE id IN ('16320000-0000-4000-8000-000000000001', '16320000-0000-4000-8000-000000000002');
-- v16.4: one star unless chosen; profile photos keep 16 and 64 px copies beside the gift photos' sizes
INSERT INTO gifts (id, owner_id, name) VALUES ('16400000-0000-4000-8000-000000000001', pg_temp.uid('dani'), 'Bufanda');
SELECT pg_temp.check('a new gift is wanted with one star by default', (SELECT priority FROM gifts WHERE id = '16400000-0000-4000-8000-000000000001') = 1);
DELETE FROM gifts WHERE id = '16400000-0000-4000-8000-000000000001';
INSERT INTO images (id, user_id, kind, width, height, bytes, in_use, variants) VALUES ('avatar-164-000000001', pg_temp.uid('dani'), 'avatar', 256, 256, 10, false, '{16,64}');
SELECT pg_temp.rejects('only known copy sizes', $$UPDATE images SET variants = '{16,32}' WHERE id = 'avatar-164-000000001'$$);
SELECT pg_temp.check('a profile photo records its small copies', (SELECT variants = '{16,64}'::smallint[] FROM images WHERE id = 'avatar-164-000000001'));
DELETE FROM images WHERE id = 'avatar-164-000000001';
-- v16.5: what the admin lets change after a reservation. The smallest amount promised for a gift (pledges and a
-- claimed gift card) caps a new minimum; one save that touches a reserved gift several times tells its givers once.
INSERT INTO gifts (id, owner_id, kind, amount_min, amount_max) VALUES ('16500000-0000-4000-8000-000000000001', pg_temp.uid('dani'), 'money', 1000, 20000);
INSERT INTO money_pledges (gift_id, giver_id, amount) VALUES ('16500000-0000-4000-8000-000000000001', pg_temp.uid('beto'), 5000), ('16500000-0000-4000-8000-000000000001', pg_temp.uid('eli'), 8000);
SELECT pg_temp.check('the smallest promise of money is found', (SELECT MIN(committed.amount) FROM (
  SELECT amount FROM money_pledges WHERE gift_id = '16500000-0000-4000-8000-000000000001'
  UNION ALL SELECT amount FROM gift_reservations WHERE gift_id = '16500000-0000-4000-8000-000000000001' AND amount IS NOT NULL) AS committed) = 5000);
CREATE FUNCTION pg_temp.tell_holders(gift uuid, notice text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO notifications (user_id, kind, gift_name)
  SELECT holder.user_id, notice, g.name
    FROM gifts g
    JOIN (SELECT reservation.reserver_id AS user_id FROM gift_reservations reservation WHERE reservation.gift_id = gift
          UNION
          SELECT share.invitee_user_id FROM split_invitations share
           WHERE share.gift_id = gift AND share.status = 'accepted' AND share.invitee_user_id IS NOT NULL
          UNION
          SELECT pledge.giver_id FROM money_pledges pledge WHERE pledge.gift_id = gift) holder ON true
   WHERE g.id = gift
     AND (notice <> 'gift_changed' OR NOT EXISTS (
       SELECT 1 FROM notifications recent
        WHERE recent.user_id = holder.user_id AND recent.kind = 'gift_changed' AND recent.gift_name = g.name
          AND recent.read_at IS NULL AND recent.created_at > now() - interval '10 minutes'))
$$;
UPDATE gifts SET name = 'Para el viaje' WHERE id = '16500000-0000-4000-8000-000000000001';
DELETE FROM notifications WHERE user_id IN (pg_temp.uid('beto'), pg_temp.uid('eli'));
SELECT pg_temp.tell_holders('16500000-0000-4000-8000-000000000001', 'gift_changed');
SELECT pg_temp.tell_holders('16500000-0000-4000-8000-000000000001', 'gift_changed');
SELECT pg_temp.check('one save tells each giver once', (SELECT count(*) FROM notifications WHERE kind = 'gift_changed' AND gift_name = 'Para el viaje') = 2);
UPDATE notifications SET read_at = now() WHERE user_id = pg_temp.uid('beto');
SELECT pg_temp.tell_holders('16500000-0000-4000-8000-000000000001', 'gift_changed');
SELECT pg_temp.check('a change after the notice was read is told again', (SELECT count(*) FROM notifications WHERE user_id = pg_temp.uid('beto') AND kind = 'gift_changed') = 2
  AND (SELECT count(*) FROM notifications WHERE user_id = pg_temp.uid('eli') AND kind = 'gift_changed') = 1);
SELECT pg_temp.tell_holders('16500000-0000-4000-8000-000000000001', 'gift_withdrawn');
SELECT pg_temp.check('a withdrawal is always told', (SELECT count(*) FROM notifications WHERE kind = 'gift_withdrawn' AND gift_name = 'Para el viaje') = 2);
DELETE FROM notifications WHERE gift_name = 'Para el viaje';
DELETE FROM money_pledges WHERE gift_id = '16500000-0000-4000-8000-000000000001';
DELETE FROM gifts WHERE id = '16500000-0000-4000-8000-000000000001';
-- v16.6: one initial budget per member (may be negative, null until set)
UPDATE user_settings SET initial_budget = -25000 WHERE user_id = pg_temp.uid('dani');
SELECT pg_temp.check('the initial budget is read with the account', (SELECT initial_budget FROM account_details WHERE username = 'dani') = -25000);
SELECT pg_temp.rejects('the initial budget has the amounts'' limits', $$UPDATE user_settings SET initial_budget = 1000000000000 WHERE user_id = pg_temp.uid('dani')$$);
UPDATE user_settings SET initial_budget = NULL WHERE user_id = pg_temp.uid('dani');
-- v16.6.1: options keep their owner's order; a new one goes last, one leaving the group forgets its place
INSERT INTO gift_groups (id, owner_id, name) VALUES ('16610000-0000-4000-8000-000000000000', pg_temp.uid('dani'), 'Carteras');
INSERT INTO gifts (id, owner_id, name, group_id) VALUES
  ('16610000-0000-4000-8000-000000000001', pg_temp.uid('dani'), 'Verde', '16610000-0000-4000-8000-000000000000');
INSERT INTO gifts (id, owner_id, name, group_id) VALUES
  ('16610000-0000-4000-8000-000000000002', pg_temp.uid('dani'), 'Roja', '16610000-0000-4000-8000-000000000000');
SELECT pg_temp.check('options are placed in the order they arrive', (SELECT array_agg(option_position ORDER BY name DESC) FROM gifts WHERE group_id = '16610000-0000-4000-8000-000000000000') = '{0,1}');
UPDATE gifts SET option_position = 5 WHERE id = '16610000-0000-4000-8000-000000000001';
UPDATE gifts SET name = 'Verde oliva', group_id = '16610000-0000-4000-8000-000000000000' WHERE id = '16610000-0000-4000-8000-000000000001';
SELECT pg_temp.check('an option keeps its place when edited', (SELECT option_position FROM gifts WHERE id = '16610000-0000-4000-8000-000000000001') = 5);
INSERT INTO gifts (id, owner_id, name) VALUES ('16610000-0000-4000-8000-000000000003', pg_temp.uid('dani'), 'Azul');
SELECT pg_temp.check('a gift on its own has no place', (SELECT option_position FROM gifts WHERE id = '16610000-0000-4000-8000-000000000003') IS NULL);
UPDATE gifts SET group_id = '16610000-0000-4000-8000-000000000000' WHERE id = '16610000-0000-4000-8000-000000000003';
SELECT pg_temp.check('a gift joining a group goes last', (SELECT option_position FROM gifts WHERE id = '16610000-0000-4000-8000-000000000003') = 6);
UPDATE gifts SET group_id = NULL WHERE id = '16610000-0000-4000-8000-000000000003';
SELECT pg_temp.check('a gift leaving its group forgets its place', (SELECT option_position FROM gifts WHERE id = '16610000-0000-4000-8000-000000000003') IS NULL);
DELETE FROM gifts WHERE id IN ('16610000-0000-4000-8000-000000000001', '16610000-0000-4000-8000-000000000002', '16610000-0000-4000-8000-000000000003');
DELETE FROM gift_groups WHERE id = '16610000-0000-4000-8000-000000000000';
-- v16.7.0: the list of backups (object names as the app writes them, known kinds and versions only)
INSERT INTO backups (object_name, kind, app_version, database_name, created_at, bytes, sha256, location, manifest) VALUES
  ('lista_v16.7.0_2026-11-30T04-20-05Z.zip', 'automatic', '16.7.0', 'lista', '2026-11-30T04:20:05Z', 1234, repeat('a', 64), 'http://storage:3900/bak/lista_v16.7.0_2026-11-30T04-20-05Z.zip', '{"format":1}');
SELECT pg_temp.check('a backup is listed with its version', (SELECT app_version FROM backups WHERE object_name = 'lista_v16.7.0_2026-11-30T04-20-05Z.zip') = '16.7.0');
SELECT pg_temp.rejects('a backup name is unique', $$INSERT INTO backups (object_name, kind, app_version, database_name, created_at, bytes, location, manifest) VALUES ('lista_v16.7.0_2026-11-30T04-20-05Z.zip', 'manual', '16.7.0', 'lista', now(), 1, 'x', '{}')$$);
SELECT pg_temp.rejects('a backup name cannot leave its bucket', $$INSERT INTO backups (object_name, kind, app_version, database_name, created_at, bytes, location, manifest) VALUES ('../lista_v16.7.0_2026-11-30T04-20-05Z.zip', 'manual', '16.7.0', 'lista', now(), 1, 'x', '{}')$$);
SELECT pg_temp.rejects('a backup has a known kind', $$INSERT INTO backups (object_name, kind, app_version, database_name, created_at, bytes, location, manifest) VALUES ('lista_v16.7.0_2026-11-30T04-20-06Z.zip', 'other', '16.7.0', 'lista', now(), 1, 'x', '{}')$$);
SELECT pg_temp.rejects('a backup has a version number', $$INSERT INTO backups (object_name, kind, app_version, database_name, created_at, bytes, location, manifest) VALUES ('lista_v16.7.0_2026-11-30T04-20-06Z.zip', 'manual', 'latest', 'lista', now(), 1, 'x', '{}')$$);
DELETE FROM backups;
-- v16.8.0: sets (a pencil case: pencil A or B + leads C + eraser D + one or two of E/F), given whole
CREATE FUNCTION pg_temp.rejects_whole(label text, statement text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    SET CONSTRAINTS gift_set_claims_check_trg IMMEDIATE;
    EXECUTE statement;
  EXCEPTION WHEN others THEN
    SET CONSTRAINTS gift_set_claims_check_trg DEFERRED;
    RAISE NOTICE 'ok: % (%)', label, SQLERRM;
    RETURN;
  END;
  RAISE EXCEPTION 'FAILED (accepted): %', label;
END $$;
INSERT INTO gift_groups (id, owner_id, name, quantity, partial_ok, kind) VALUES (gen_random_uuid(), pg_temp.uid('eli'), 'Estuche', 2, true, 'set');
INSERT INTO gift_group_parts (id, group_id, position, label, pick_min, pick_max)
  SELECT gen_random_uuid(), grp.id, part.position, part.label, part.pick_min, part.pick_max FROM gift_groups grp,
         (VALUES (0, 'Portaminas', 1, 1), (1, NULL, 1, 1), (2, NULL, 1, 1), (3, 'Color', 1, 2)) AS part(position, label, pick_min, pick_max)
   WHERE grp.name = 'Estuche';
CREATE TEMPORARY TABLE estuche_elements AS
  SELECT gen_random_uuid() AS id, element.name, element.position
    FROM (VALUES ('Portaminas A', 0), ('Portaminas B', 0), ('Minas C', 1), ('Goma D', 2), ('Color E', 3), ('Color F', 3)) AS element(name, position);
-- 16.9.0: each element its own alternative of one unit (what 16.8.0 meant)
INSERT INTO gift_part_alternatives (id, part_id, position)
  SELECT element.id, (SELECT id FROM gift_group_parts WHERE group_id = grp.id AND position = element.position), 0
    FROM gift_groups grp, estuche_elements element WHERE grp.name = 'Estuche';
INSERT INTO gifts (id, owner_id, name, price, group_id, part_id, alternative_id)
  SELECT element.id, pg_temp.uid('eli'), element.name, 1000, grp.id, (SELECT id FROM gift_group_parts WHERE group_id = grp.id AND position = element.position), element.id
    FROM gift_groups grp, estuche_elements element WHERE grp.name = 'Estuche';
SELECT pg_temp.rejects('an element of a set belongs to one of its parts', $$INSERT INTO gifts (id, owner_id, name, group_id) SELECT gen_random_uuid(), pg_temp.uid('eli'), 'Suelto', id FROM gift_groups WHERE name = 'Estuche'$$);
SELECT pg_temp.rejects('only the elements of a set have a part', $$UPDATE gifts SET part_id = (SELECT id FROM gift_group_parts LIMIT 1) WHERE id = (SELECT id FROM gifts WHERE group_id IS NULL LIMIT 1)$$);
INSERT INTO gift_groups (id, owner_id, name) VALUES (gen_random_uuid(), pg_temp.uid('eli'), 'Opciones de prueba');
SELECT pg_temp.rejects('only a set has parts', $$INSERT INTO gift_group_parts (id, group_id) SELECT gen_random_uuid(), id FROM gift_groups WHERE name = 'Opciones de prueba'$$);
DELETE FROM gift_groups WHERE name = 'Opciones de prueba';
SELECT pg_temp.rejects('a part never asks for fewer than none (16.11.1: 0 is an optional part)', $$UPDATE gift_group_parts SET pick_min = -1 WHERE label = 'Color'$$);
INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('ana'), 1 FROM gifts WHERE name IN ('Portaminas A', 'Minas C', 'Goma D', 'Color E');
SELECT pg_temp.check('a whole set is given: A + C + D + E', gift_group_taken((SELECT id FROM gift_groups WHERE name = 'Estuche'), NULL) = 1);
SELECT pg_temp.check('the giver holds one set', gift_group_taken((SELECT id FROM gift_groups WHERE name = 'Estuche'), pg_temp.uid('ana')) = 1);
SELECT pg_temp.rejects_whole('a choice gives no more than it asks (A and B)', $$INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('beto'), 1 FROM gifts WHERE name IN ('Portaminas A', 'Portaminas B', 'Minas C', 'Goma D', 'Color E')$$);
SELECT pg_temp.rejects_whole('an included element is never left out (no eraser)', $$INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('beto'), 1 FROM gifts WHERE name IN ('Portaminas B', 'Minas C', 'Color E')$$);
SELECT pg_temp.rejects_whole('a choice gives at least one (no color)', $$INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('beto'), 1 FROM gifts WHERE name IN ('Portaminas B', 'Minas C', 'Goma D')$$);
SELECT pg_temp.rejects_whole('every element for the same number of sets', $$INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('beto'), CASE WHEN name = 'Goma D' THEN 2 ELSE 1 END FROM gifts WHERE name IN ('Portaminas B', 'Minas C', 'Goma D', 'Color E')$$);
SELECT pg_temp.rejects_whole('never more sets than asked for (1 + 2 > 2)', $$INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('beto'), 2 FROM gifts WHERE name IN ('Portaminas B', 'Minas C', 'Goma D', 'Color E')$$);
INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('beto'), 1 FROM gifts WHERE name IN ('Portaminas B', 'Minas C', 'Goma D', 'Color E', 'Color F');
SELECT pg_temp.check('two sets given, one with both colors', gift_group_taken((SELECT id FROM gift_groups WHERE name = 'Estuche'), NULL) = 2);
UPDATE users SET status = 'blocked' WHERE username = 'beto';
SELECT pg_temp.check('a blocked giver''s set is held whole', gift_group_taken((SELECT id FROM gift_groups WHERE name = 'Estuche'), NULL) = 1 AND (SELECT count(*) FROM held_reservations WHERE user_id = pg_temp.uid('beto') AND gift_id IN (SELECT id FROM gifts WHERE group_id = (SELECT id FROM gift_groups WHERE name = 'Estuche'))) = 5);
UPDATE users SET status = 'active' WHERE username = 'beto';
SELECT pg_temp.check('unblocked: the set is taken back whole', gift_group_taken((SELECT id FROM gift_groups WHERE name = 'Estuche'), pg_temp.uid('beto')) = 1);
UPDATE users SET status = 'blocked' WHERE username = 'beto';
INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('dani'), 1 FROM gifts WHERE name IN ('Portaminas A', 'Minas C', 'Goma D', 'Color F');
UPDATE users SET status = 'active' WHERE username = 'beto';
SELECT pg_temp.check('a set taken meanwhile is not taken back (and unblocking works)', gift_group_taken((SELECT id FROM gift_groups WHERE name = 'Estuche'), pg_temp.uid('beto')) = 0 AND (SELECT status FROM users WHERE username = 'beto') = 'active' AND gift_group_taken((SELECT id FROM gift_groups WHERE name = 'Estuche'), NULL) = 2);
DELETE FROM gift_reservations WHERE reserver_id = pg_temp.uid('dani') AND gift_id IN (SELECT id FROM gifts WHERE group_id = (SELECT id FROM gift_groups WHERE name = 'Estuche'));
INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('beto'), 1 FROM gifts WHERE name IN ('Portaminas B', 'Minas C', 'Goma D', 'Color E', 'Color F');
SELECT pg_temp.rejects('the composition stays while somebody gives it (new element)', $$INSERT INTO gift_part_alternatives (id, part_id) SELECT gen_random_uuid(), part.id FROM gift_groups grp JOIN gift_group_parts part ON part.group_id = grp.id AND part.position = 1 WHERE grp.name = 'Estuche'$$);
SELECT pg_temp.rejects('the composition stays while somebody gives it (an element to another alternative)', $$UPDATE gifts SET alternative_id = (SELECT alternative_id FROM gifts WHERE name = 'Portaminas A') WHERE name = 'Portaminas B'$$);
SELECT pg_temp.rejects('the composition stays while somebody gives it (picks)', $$UPDATE gift_group_parts SET pick_max = 2 WHERE label = 'Portaminas'$$);
SELECT pg_temp.rejects('a set somebody gives keeps its kind', $$UPDATE gift_groups SET kind = 'options' WHERE name = 'Estuche'$$);
SELECT pg_temp.rejects('the sets never drop below what was taken', $$UPDATE gift_groups SET quantity = 1 WHERE name = 'Estuche'$$);
UPDATE gift_group_parts SET label = 'Lápiz' WHERE label = 'Portaminas';
SELECT pg_temp.check('a part''s name may change any time', EXISTS (SELECT 1 FROM gift_group_parts WHERE label = 'Lápiz'));
SELECT pg_temp.rejects_whole('a set is released whole (not just the eraser)', $$DELETE FROM gift_reservations WHERE reserver_id = pg_temp.uid('ana') AND gift_id = (SELECT id FROM gifts WHERE name = 'Goma D')$$);
DELETE FROM gift_reservations WHERE reserver_id = pg_temp.uid('ana') AND gift_id IN (SELECT id FROM gifts WHERE group_id = (SELECT id FROM gift_groups WHERE name = 'Estuche'));
UPDATE gift_groups SET quantity = 1 WHERE name = 'Estuche';
SELECT pg_temp.check('released whole: one set left, now asked once', gift_group_taken((SELECT id FROM gift_groups WHERE name = 'Estuche'), NULL) = 1 AND (SELECT quantity FROM gift_groups WHERE name = 'Estuche') = 1);
DELETE FROM gift_reservations WHERE reserver_id = pg_temp.uid('beto') AND gift_id IN (SELECT id FROM gifts WHERE group_id = (SELECT id FROM gift_groups WHERE name = 'Estuche'));
UPDATE gifts SET part_id = (SELECT part_id FROM gifts WHERE name = 'Minas C'), alternative_id = (SELECT alternative_id FROM gifts WHERE name = 'Minas C') WHERE name = 'Goma D';
SELECT pg_temp.check('a part left without elements is gone', (SELECT count(*) FROM gift_group_parts part JOIN gift_groups grp ON grp.id = part.group_id WHERE grp.name = 'Estuche') = 3);
SELECT pg_temp.check('an alternative left without elements is gone', NOT EXISTS (SELECT 1 FROM gift_part_alternatives WHERE id = (SELECT id FROM gifts WHERE name = 'Goma D')));
UPDATE gift_groups SET kind = 'options' WHERE name = 'Estuche';
UPDATE gifts SET part_id = NULL, alternative_id = NULL WHERE group_id = (SELECT id FROM gift_groups WHERE name = 'Estuche');
SELECT pg_temp.check('a set nobody gives becomes a group of options (its parts gone)', NOT EXISTS (SELECT 1 FROM gift_group_parts part JOIN gift_groups grp ON grp.id = part.group_id WHERE grp.name = 'Estuche'));
DELETE FROM gifts WHERE group_id = (SELECT id FROM gift_groups WHERE name = 'Estuche');

-- v16.11.1: optional parts — (A or B) + C + (maybe D or maybe E), asked twice
INSERT INTO gift_groups (id, owner_id, name, quantity, partial_ok, kind) VALUES (gen_random_uuid(), pg_temp.uid('eli'), 'Paquete', 2, true, 'set');
INSERT INTO gift_group_parts (id, group_id, position, label, pick_min, pick_max)
  SELECT gen_random_uuid(), grp.id, part.position, part.label, part.pick_min, part.pick_max FROM gift_groups grp,
         (VALUES (0, 'Lápiz', 1, 1), (1, NULL, 1, 1), (2, 'Tal vez', 0, 1)) AS part(position, label, pick_min, pick_max)
   WHERE grp.name = 'Paquete';
CREATE TEMPORARY TABLE paquete_elements AS
  SELECT gen_random_uuid() AS id, element.name, element.position
    FROM (VALUES ('Lápiz A', 0), ('Lápiz B', 0), ('Cuaderno C', 1), ('Tal vez D', 2), ('Tal vez E', 2)) AS element(name, position);
INSERT INTO gift_part_alternatives (id, part_id, position)
  SELECT element.id, (SELECT id FROM gift_group_parts WHERE group_id = grp.id AND position = element.position), 0
    FROM gift_groups grp, paquete_elements element WHERE grp.name = 'Paquete';
INSERT INTO gifts (id, owner_id, name, price, group_id, part_id, alternative_id)
  SELECT element.id, pg_temp.uid('eli'), element.name, 1000, grp.id, (SELECT id FROM gift_group_parts WHERE group_id = grp.id AND position = element.position), element.id
    FROM gift_groups grp, paquete_elements element WHERE grp.name = 'Paquete';
SELECT pg_temp.check('an optional part asks for 0 at least', EXISTS (SELECT 1 FROM gift_group_parts WHERE label = 'Tal vez' AND pick_min = 0));
SELECT pg_temp.rejects_whole('the optional part never goes alone (no pencil, no notebook)', $$INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('beto'), 1 FROM gifts WHERE name IN ('Tal vez D')$$);
SELECT pg_temp.rejects_whole('the optional part gives no more than it asks (D and E)', $$INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('beto'), 1 FROM gifts WHERE name IN ('Lápiz A', 'Cuaderno C', 'Tal vez D', 'Tal vez E')$$);
INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('ana'), 1 FROM gifts WHERE name IN ('Lápiz A', 'Cuaderno C');
SET CONSTRAINTS gift_set_claims_check_trg IMMEDIATE;
SET CONSTRAINTS gift_set_claims_check_trg DEFERRED;
SELECT pg_temp.check('a set given without its optional part: A + C', gift_group_taken((SELECT id FROM gift_groups WHERE name = 'Paquete'), pg_temp.uid('ana')) = 1);
INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('beto'), 1 FROM gifts WHERE name IN ('Lápiz B', 'Cuaderno C', 'Tal vez E');
SET CONSTRAINTS gift_set_claims_check_trg IMMEDIATE;
SET CONSTRAINTS gift_set_claims_check_trg DEFERRED;
SELECT pg_temp.check('a set given with one of its optional elements: B + C + E', gift_group_taken((SELECT id FROM gift_groups WHERE name = 'Paquete'), NULL) = 2);
SELECT pg_temp.rejects('an optional part stays as it is while somebody gives the set', $$UPDATE gift_group_parts SET pick_min = 1 WHERE label = 'Tal vez'$$);
DELETE FROM gift_reservations WHERE gift_id IN (SELECT id FROM gifts WHERE group_id = (SELECT id FROM gift_groups WHERE name = 'Paquete'));
DELETE FROM gifts WHERE group_id = (SELECT id FROM gift_groups WHERE name = 'Paquete');
DELETE FROM gift_groups WHERE name = 'Paquete';

-- v16.9.0: alternatives with units: (5 × A or 3 among B and C) + D + E + (1 × H or 1 × F), asked twice
INSERT INTO gift_groups (id, owner_id, name, quantity, partial_ok, kind) VALUES (gen_random_uuid(), pg_temp.uid('eli'), 'Combinado', 2, true, 'set');
INSERT INTO gift_group_parts (id, group_id, position, label, pick_min, pick_max)
  SELECT gen_random_uuid(), grp.id, part.position, part.label, 1, 1 FROM gift_groups grp,
         (VALUES (0, 'Lápices'), (1, NULL), (2, NULL), (3, 'Libreta')) AS part(position, label)
   WHERE grp.name = 'Combinado';
CREATE TEMPORARY TABLE combined_alternatives AS
  SELECT gen_random_uuid() AS id, alternative.key, alternative.position, alternative.units
    FROM (VALUES ('5A', 0, 5), ('3BC', 0, 3), ('D', 1, 1), ('E', 2, 1), ('H', 3, 1), ('F', 3, 1)) AS alternative(key, position, units);
INSERT INTO gift_part_alternatives (id, part_id, position, units)
  SELECT alternative.id, part.id, 0, alternative.units
    FROM combined_alternatives alternative JOIN gift_group_parts part ON part.position = alternative.position
    JOIN gift_groups grp ON grp.id = part.group_id AND grp.name = 'Combinado';
INSERT INTO gifts (id, owner_id, name, price, group_id, part_id, alternative_id)
  SELECT gen_random_uuid(), pg_temp.uid('eli'), element.name, 500, grp.id, alternative.part_id, alternative.id
    FROM (VALUES ('Lápiz A', '5A'), ('Lápiz B', '3BC'), ('Lápiz C', '3BC'), ('Sacapuntas D', 'D'), ('Regla E', 'E'), ('Libreta H', 'H'), ('Libreta F', 'F')) AS element(name, key)
    JOIN combined_alternatives ids ON ids.key = element.key
    JOIN gift_part_alternatives alternative ON alternative.id = ids.id
    JOIN gift_groups grp ON grp.name = 'Combinado';
SELECT pg_temp.rejects('an element belongs to an alternative of its own part', $$UPDATE gifts SET alternative_id = (SELECT alternative_id FROM gifts WHERE name = 'Libreta H') WHERE name = 'Lápiz A'$$);
SELECT pg_temp.rejects('an alternative gives 1 to 20 units', $$UPDATE gift_part_alternatives SET units = 0 WHERE id = (SELECT alternative_id FROM gifts WHERE name = 'Lápiz A')$$);
INSERT INTO gift_reservations (gift_id, reserver_id, quantity)
  SELECT id, pg_temp.uid('ana'), CASE WHEN name = 'Lápiz A' THEN 5 ELSE 1 END FROM gifts WHERE name IN ('Lápiz A', 'Sacapuntas D', 'Regla E', 'Libreta H');
SELECT pg_temp.check('5 × A + D + E + H is one whole set', gift_group_taken((SELECT id FROM gift_groups WHERE name = 'Combinado'), pg_temp.uid('ana')) = 1);
SELECT pg_temp.rejects_whole('an alternative gives all its units (4 of 5)', $$INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('beto'), CASE WHEN name = 'Lápiz A' THEN 4 ELSE 1 END FROM gifts WHERE name IN ('Lápiz A', 'Sacapuntas D', 'Regla E', 'Libreta F')$$);
SELECT pg_temp.rejects_whole('units shared among B and C add up to 3 (2 + 2)', $$INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('beto'), CASE WHEN name IN ('Lápiz B', 'Lápiz C') THEN 2 ELSE 1 END FROM gifts WHERE name IN ('Lápiz B', 'Lápiz C', 'Sacapuntas D', 'Regla E', 'Libreta F')$$);
SELECT pg_temp.rejects_whole('one alternative of the choice, not both (5 × A and 3 × B)', $$INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('beto'), CASE WHEN name = 'Lápiz A' THEN 5 WHEN name = 'Lápiz B' THEN 3 ELSE 1 END FROM gifts WHERE name IN ('Lápiz A', 'Lápiz B', 'Sacapuntas D', 'Regla E', 'Libreta F')$$);
SELECT pg_temp.rejects('an element never holds more than its units times the sets asked for (11 > 2 × 5)', $$INSERT INTO gift_reservations (gift_id, reserver_id, quantity) SELECT id, pg_temp.uid('beto'), 11 FROM gifts WHERE name = 'Lápiz A'$$);
INSERT INTO gift_reservations (gift_id, reserver_id, quantity)
  SELECT id, pg_temp.uid('beto'), CASE WHEN name = 'Lápiz B' THEN 2 ELSE 1 END FROM gifts WHERE name IN ('Lápiz B', 'Lápiz C', 'Sacapuntas D', 'Regla E', 'Libreta F');
SELECT pg_temp.check('2 × B + 1 × C + D + E + F is the second set', gift_group_taken((SELECT id FROM gift_groups WHERE name = 'Combinado'), NULL) = 2);
SELECT pg_temp.rejects('the units stay while somebody gives the set', $$UPDATE gift_part_alternatives SET units = 4 WHERE id = (SELECT alternative_id FROM gifts WHERE name = 'Lápiz A')$$);
UPDATE gift_part_alternatives SET position = 1 WHERE id = (SELECT alternative_id FROM gifts WHERE name = 'Lápiz A');
SELECT pg_temp.check('an alternative''s place may change any time', (SELECT position FROM gift_part_alternatives WHERE id = (SELECT alternative_id FROM gifts WHERE name = 'Lápiz A')) = 1);
UPDATE users SET status = 'blocked' WHERE username = 'beto';
SELECT pg_temp.check('blocked: the shared alternative is held whole', gift_group_taken((SELECT id FROM gift_groups WHERE name = 'Combinado'), NULL) = 1 AND (SELECT sum(quantity) FROM held_reservations WHERE user_id = pg_temp.uid('beto') AND gift_id IN (SELECT id FROM gifts WHERE name IN ('Lápiz B', 'Lápiz C'))) = 3);
UPDATE users SET status = 'active' WHERE username = 'beto';
SELECT pg_temp.check('unblocked: taken back whole (2 × B + 1 × C)', gift_group_taken((SELECT id FROM gift_groups WHERE name = 'Combinado'), pg_temp.uid('beto')) = 1 AND (SELECT quantity FROM gift_reservations WHERE reserver_id = pg_temp.uid('beto') AND gift_id = (SELECT id FROM gifts WHERE name = 'Lápiz B')) = 2);
DELETE FROM gift_reservations WHERE gift_id IN (SELECT id FROM gifts WHERE group_id = (SELECT id FROM gift_groups WHERE name = 'Combinado'));
UPDATE gift_part_alternatives SET units = 2 WHERE id = (SELECT alternative_id FROM gifts WHERE name = 'Libreta H');
SELECT pg_temp.check('nobody gives it: the units may change', (SELECT units FROM gift_part_alternatives WHERE id = (SELECT alternative_id FROM gifts WHERE name = 'Libreta H')) = 2);
DELETE FROM gifts WHERE group_id = (SELECT id FROM gift_groups WHERE name = 'Combinado');
SELECT pg_temp.check('a set''s alternatives go with its elements', NOT EXISTS (SELECT 1 FROM combined_alternatives ids JOIN gift_part_alternatives alternative ON alternative.id = ids.id));

-- v16.14.0: a pack (combined gift) also holds money and gift cards; whoever gives it chooses their amounts (the total
-- of their units), never pledged. (Bolso) + Dinero + 2 × Giftcard, asked twice. A group of options still holds items.
INSERT INTO gift_groups (id, owner_id, name, quantity, partial_ok, kind) VALUES (gen_random_uuid(), pg_temp.uid('eli'), 'Pack 16.14', 2, true, 'set');
INSERT INTO gift_group_parts (id, group_id, position, label, pick_min, pick_max)
  SELECT gen_random_uuid(), grp.id, part.position, NULL, 1, 1 FROM gift_groups grp, (VALUES (0), (1), (2)) AS part(position) WHERE grp.name = 'Pack 16.14';
CREATE TEMPORARY TABLE pack_alternatives AS
  SELECT gen_random_uuid() AS id, alternative.key, alternative.position, alternative.units
    FROM (VALUES ('bag', 0, 1), ('money', 1, 1), ('card', 2, 2)) AS alternative(key, position, units);
INSERT INTO gift_part_alternatives (id, part_id, position, units)
  SELECT alternative.id, part.id, 0, alternative.units
    FROM pack_alternatives alternative JOIN gift_group_parts part ON part.position = alternative.position
    JOIN gift_groups grp ON grp.id = part.group_id AND grp.name = 'Pack 16.14';
INSERT INTO gifts (id, owner_id, name, price, group_id, part_id, alternative_id)
  SELECT gen_random_uuid(), pg_temp.uid('eli'), 'Bolso pack', 20000, grp.id, alternative.part_id, alternative.id
    FROM pack_alternatives ids JOIN gift_part_alternatives alternative ON alternative.id = ids.id JOIN gift_groups grp ON grp.name = 'Pack 16.14' WHERE ids.key = 'bag';
INSERT INTO gifts (id, owner_id, kind, name, amount_min, amount_max, group_id, part_id, alternative_id)
  SELECT gen_random_uuid(), pg_temp.uid('eli'), 'money', 'Dinero pack', 5000, 30000, grp.id, alternative.part_id, alternative.id
    FROM pack_alternatives ids JOIN gift_part_alternatives alternative ON alternative.id = ids.id JOIN gift_groups grp ON grp.name = 'Pack 16.14' WHERE ids.key = 'money';
INSERT INTO gifts (id, owner_id, kind, name, store, amount_min, amount_max, group_id, part_id, alternative_id)
  SELECT gen_random_uuid(), pg_temp.uid('eli'), 'giftcard', 'Giftcard pack', 'Tienda', 10000, 50000, grp.id, alternative.part_id, alternative.id
    FROM pack_alternatives ids JOIN gift_part_alternatives alternative ON alternative.id = ids.id JOIN gift_groups grp ON grp.name = 'Pack 16.14' WHERE ids.key = 'card';
SELECT pg_temp.check('a pack holds an item, money and gift cards', (SELECT count(*) FROM gifts WHERE group_id = (SELECT id FROM gift_groups WHERE name = 'Pack 16.14')) = 3);
INSERT INTO gift_groups (id, owner_id, name) VALUES (gen_random_uuid(), pg_temp.uid('eli'), 'Opciones 16.14');
SELECT pg_temp.rejects('a group of options holds ordinary gifts only (money)', $$INSERT INTO gifts (id, owner_id, kind, amount_min, amount_max, group_id) SELECT gen_random_uuid(), pg_temp.uid('eli'), 'money', 0, 100, id FROM gift_groups WHERE name = 'Opciones 16.14'$$);
SELECT pg_temp.rejects('a group of options holds ordinary gifts only (gift card)', $$INSERT INTO gifts (id, owner_id, kind, amount_min, amount_max, group_id) SELECT gen_random_uuid(), pg_temp.uid('eli'), 'giftcard', 0, 100, id FROM gift_groups WHERE name = 'Opciones 16.14'$$);
DELETE FROM gift_groups WHERE name = 'Opciones 16.14';
SELECT pg_temp.rejects('an element of any kind keeps one unit of its own', $$UPDATE gifts SET quantity = 2 WHERE name = 'Giftcard pack'$$);
SELECT pg_temp.rejects('the money of a pack is never pledged', $$INSERT INTO money_pledges (gift_id, giver_id, amount) SELECT id, pg_temp.uid('ana'), 10000 FROM gifts WHERE name = 'Dinero pack'$$);
SELECT pg_temp.rejects_whole('the money of a pack is given for an amount', $$INSERT INTO gift_reservations (gift_id, reserver_id, quantity, amount) SELECT id, pg_temp.uid('ana'), CASE WHEN name = 'Giftcard pack' THEN 2 ELSE 1 END, CASE WHEN name = 'Giftcard pack' THEN 20000 END FROM gifts WHERE name IN ('Bolso pack', 'Dinero pack', 'Giftcard pack')$$);
SELECT pg_temp.rejects('each gift card of a pack is worth at least its minimum (2 × 10 000 > 15 000)', $$INSERT INTO gift_reservations (gift_id, reserver_id, quantity, amount) SELECT id, pg_temp.uid('ana'), 2, 15000 FROM gifts WHERE name = 'Giftcard pack'$$);
SELECT pg_temp.rejects('an item of a pack carries no amount', $$INSERT INTO gift_reservations (gift_id, reserver_id, quantity, amount) SELECT id, pg_temp.uid('ana'), 1, 100 FROM gifts WHERE name = 'Bolso pack'$$);
INSERT INTO gift_reservations (gift_id, reserver_id, quantity, amount)
  SELECT id, pg_temp.uid('ana'), CASE WHEN name = 'Giftcard pack' THEN 2 ELSE 1 END,
         CASE WHEN name = 'Giftcard pack' THEN 40000 WHEN name = 'Dinero pack' THEN 12000 END
    FROM gifts WHERE name IN ('Bolso pack', 'Dinero pack', 'Giftcard pack');
SELECT pg_temp.check('a pack given whole with its amounts', gift_group_taken((SELECT id FROM gift_groups WHERE name = 'Pack 16.14'), pg_temp.uid('ana')) = 1
  AND (SELECT amount FROM gift_reservations WHERE gift_id = (SELECT id FROM gifts WHERE name = 'Dinero pack')) = 12000);
INSERT INTO gift_reservations (gift_id, reserver_id, quantity, amount)
  SELECT id, pg_temp.uid('beto'), CASE WHEN name = 'Giftcard pack' THEN 2 ELSE 1 END,
         CASE WHEN name = 'Giftcard pack' THEN 20000 WHEN name = 'Dinero pack' THEN 5000 END
    FROM gifts WHERE name IN ('Bolso pack', 'Dinero pack', 'Giftcard pack');
SELECT pg_temp.check('the second pack, at the minimums', gift_group_taken((SELECT id FROM gift_groups WHERE name = 'Pack 16.14'), NULL) = 2);
SELECT pg_temp.rejects('a pack holding money stays a pack', $$UPDATE gift_groups SET kind = 'options' WHERE name = 'Pack 16.14'$$);
INSERT INTO gifts (id, owner_id, kind, name, amount_min, amount_max) VALUES (gen_random_uuid(), pg_temp.uid('eli'), 'money', 'Dinero suelto', 0, 5000);
SELECT pg_temp.rejects('standalone money is still pledged, never reserved', $$INSERT INTO gift_reservations (gift_id, reserver_id, quantity, amount) SELECT id, pg_temp.uid('ana'), 1, 1000 FROM gifts WHERE name = 'Dinero suelto'$$);
INSERT INTO money_pledges (gift_id, giver_id, amount) SELECT id, pg_temp.uid('ana'), 1000 FROM gifts WHERE name = 'Dinero suelto';
SELECT pg_temp.check('standalone money still takes pledges', EXISTS (SELECT 1 FROM money_pledges p JOIN gifts g ON g.id = p.gift_id WHERE g.name = 'Dinero suelto'));
DELETE FROM gifts WHERE name = 'Dinero suelto';
UPDATE users SET status = 'blocked' WHERE username = 'beto';
SELECT pg_temp.check('blocked: the pack is held whole with its amounts', gift_group_taken((SELECT id FROM gift_groups WHERE name = 'Pack 16.14'), NULL) = 1
  AND (SELECT amount FROM held_reservations WHERE user_id = pg_temp.uid('beto') AND gift_id = (SELECT id FROM gifts WHERE name = 'Giftcard pack')) = 20000);
UPDATE users SET status = 'active' WHERE username = 'beto';
SELECT pg_temp.check('unblocked: the pack is taken back whole', gift_group_taken((SELECT id FROM gift_groups WHERE name = 'Pack 16.14'), pg_temp.uid('beto')) = 1);
DELETE FROM gift_reservations WHERE gift_id IN (SELECT id FROM gifts WHERE group_id = (SELECT id FROM gift_groups WHERE name = 'Pack 16.14'));
SELECT pg_temp.rejects('nobody gives it, still a pack: money never becomes an option', $$UPDATE gift_groups SET kind = 'options' WHERE name = 'Pack 16.14'$$);
DELETE FROM gifts WHERE group_id = (SELECT id FROM gift_groups WHERE name = 'Pack 16.14');
SELECT pg_temp.check('a pack goes with its last element', NOT EXISTS (SELECT 1 FROM gift_groups WHERE name = 'Pack 16.14'));

-- v16.9.0: one phone per account; e-mails and invitations
SELECT pg_temp.rejects('a phone belongs to one account', $$UPDATE user_profiles SET phone = '+56911112222' WHERE user_id IN (pg_temp.uid('ana'), pg_temp.uid('beto'))$$);
SELECT pg_temp.rejects('a member e-mail is admin or reminder', $$INSERT INTO member_mails (user_id, kind, subject, status) VALUES (pg_temp.uid('ana'), 'spam', 'Hola', 'sent')$$);
INSERT INTO member_mails (user_id, kind, subject, status) VALUES (pg_temp.uid('ana'), 'admin', 'Hola', 'sent');
INSERT INTO account_invitations (id, inviter_id) VALUES (gen_random_uuid(), pg_temp.uid('ana'));
SELECT pg_temp.rejects('one invitation waiting per member', $$INSERT INTO account_invitations (id, inviter_id) VALUES (gen_random_uuid(), pg_temp.uid('ana'))$$);
SELECT pg_temp.rejects('an invitation is sent with its address, link and expiry together', $$UPDATE account_invitations SET sent_at = now() WHERE inviter_id = pg_temp.uid('ana')$$);
UPDATE account_invitations SET sent_at = now(), email = 'nuevo@example.com', token_hash = repeat('a', 64), expires_at = now() + interval '14 days' WHERE inviter_id = pg_temp.uid('ana');
INSERT INTO account_invitations (id, inviter_id) VALUES (gen_random_uuid(), pg_temp.uid('ana'));
SELECT pg_temp.check('a sent invitation frees the place for another permission', (SELECT count(*) FROM account_invitations WHERE inviter_id = pg_temp.uid('ana')) = 2);
DELETE FROM account_invitations;
DELETE FROM member_mails;
SELECT pg_temp.check('a new account owes nothing to accept', NOT (SELECT expectations_pending FROM users WHERE username = 'ana'));

-- v16.11.2: a gift photo's tiny preview (base64url WebP), kept with the photo
INSERT INTO images (id, user_id, kind, width, height, bytes, in_use) VALUES ('photo-preview-000001', pg_temp.uid('ana'), 'gift', 10, 10, 10, false);
UPDATE images SET preview = 'UklGRmAAAABXRUJQVlA4IFQAAAAwAwCdASoUAA0APu1iqU2ppaOiMAgBMB2JbACdACHEgDSAAM44r28_2zDnbZ8uB-rUyCAL_JB2D-utc0x0hf4oD93HarfmPHwUdE1KsNRDEBAAAAA' WHERE id = 'photo-preview-000001';
SELECT pg_temp.check('a photo keeps its tiny preview', (SELECT preview FROM images WHERE id = 'photo-preview-000001') = 'UklGRmAAAABXRUJQVlA4IFQAAAAwAwCdASoUAA0APu1iqU2ppaOiMAgBMB2JbACdACHEgDSAAM44r28_2zDnbZ8uB-rUyCAL_JB2D-utc0x0hf4oD93HarfmPHwUdE1KsNRDEBAAAAA');
SELECT pg_temp.rejects('a preview is only base64url text', $$UPDATE images SET preview = 'data:image/webp;base64,AAAA' WHERE id = 'photo-preview-000001'$$);
SELECT pg_temp.rejects('a preview is tiny', $$UPDATE images SET preview = repeat('A', 2001) WHERE id = 'photo-preview-000001'$$);
DELETE FROM images WHERE id = 'photo-preview-000001';
