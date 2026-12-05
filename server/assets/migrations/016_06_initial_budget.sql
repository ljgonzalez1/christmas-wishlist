-- 16.6: one number for the money a member manages, the "initial budget", in the finances. Until 16.5 there were two:
-- the Christmas budget (in the profile) and the opening balance of the finances. Each person keeps ONE value:
--   - with a budget (> 0): the budget becomes the initial budget (the opening balance is set aside);
--   - with only an opening balance (≠ 0): it becomes the initial budget;
--   - with neither: no initial budget yet (null; asked when they want, or at sign-up).
-- The two old values are then cleared (their columns stay, unused, so nothing else of the schema changes). No id, row
-- or stored file is touched; the incomes and expenses of the finances stay as they are (they now add to or take from
-- that budget). All in this migration's transaction.

ALTER TABLE user_settings ADD COLUMN initial_budget bigint
  CHECK (initial_budget IS NULL OR initial_budget BETWEEN -999999999999 AND 999999999999);

UPDATE user_settings SET initial_budget = gift_budget WHERE gift_budget IS NOT NULL AND gift_budget > 0;
UPDATE user_settings SET initial_budget = starting_balance WHERE initial_budget IS NULL AND starting_balance <> 0;
UPDATE user_settings SET gift_budget = NULL, starting_balance = 0 WHERE gift_budget IS NOT NULL OR starting_balance <> 0;

-- The account view reads the new value too (appended: every column it had stays where it was)
CREATE OR REPLACE VIEW account_details AS
SELECT account.id, account.public_id, account.username, account.email, account.role, account.status,
       account.must_change_password, account.password_policy_exempt, account.token_version, account.failed_logins,
       account.locked_until, account.created_by, account.approved_at, account.blocked_at, account.block_reason,
       account.admin_notes, account.last_login_at, account.welcomed_at, account.password_changed_at, account.email_verified_at, account.created_at,
       profile.name, profile.given_names, profile.family_names, profile.nickname, profile.avatar_image_id, profile.phone, profile.address,
       COALESCE(profile.address_shared, false) AS address_shared, profile.birthday_day, profile.birthday_month,
       profile.shirt_size, profile.pants_size, profile.shoe_size, profile.likes, profile.dislikes,
       settings.locale, settings.display_preferences, settings.gift_budget, COALESCE(settings.starting_balance, 0) AS starting_balance,
       settings.max_gift_options, settings.initial_budget
  FROM users account
  LEFT JOIN user_profiles profile ON profile.user_id = account.id
  LEFT JOIN user_settings settings ON settings.user_id = account.id;
