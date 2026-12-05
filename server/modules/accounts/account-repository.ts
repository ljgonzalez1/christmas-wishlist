import type { DisplayPreferences } from '#shared/domain/display-preferences'
import { convertToJsonValue, type QueryRunner } from '#server/core/database/connection'
import { convertRowToAccount, type AccountRow } from './account-row'
import type { Account, NewAccount, ProfileChanges, SettingsChanges } from './account-types'

export async function findAccountById(runner: QueryRunner, accountId: string): Promise<Account | null> {
  const [row] = await runner<AccountRow[]>`SELECT * FROM account_details WHERE id = ${accountId}`
  return row ? convertRowToAccount(row) : null
}

export async function findAccountByPublicId(runner: QueryRunner, publicId: string): Promise<Account | null> {
  const [row] = await runner<AccountRow[]>`SELECT * FROM account_details WHERE public_id = ${publicId}`
  return row ? convertRowToAccount(row) : null
}

/** By username or e-mail (sign-in accepts either). */
export async function findAccountByLogin(runner: QueryRunner, login: string): Promise<Account | null> {
  const [row] = await runner<AccountRow[]>`SELECT * FROM account_details WHERE username = ${login} OR lower(email) = ${login} LIMIT 1`
  return row ? convertRowToAccount(row) : null
}

export async function findAccountByEmail(runner: QueryRunner, email: string): Promise<Account | null> {
  const [row] = await runner<AccountRow[]>`SELECT * FROM account_details WHERE lower(email) = ${email}`
  return row ? convertRowToAccount(row) : null
}

export async function findAdministrator(runner: QueryRunner): Promise<Account | null> {
  const [row] = await runner<AccountRow[]>`SELECT * FROM account_details WHERE role = 'admin'`
  return row ? convertRowToAccount(row) : null
}

/** Active family members (never the administrator), ordered by name. */
export async function listActiveMembers(runner: QueryRunner): Promise<Account[]> {
  const rows = await runner<AccountRow[]>`
    SELECT * FROM account_details WHERE role = 'user' AND status = 'active'
    ORDER BY lower(COALESCE(nickname, name, public_id))`
  return rows.map(convertRowToAccount)
}

export async function isUsernameTaken(runner: QueryRunner, username: string): Promise<boolean> {
  const [row] = await runner<{ taken: boolean }[]>`SELECT EXISTS (SELECT 1 FROM users WHERE username = ${username}) AS taken`
  return row?.taken ?? false
}

/** The usernames among these names (a path about to be reserved must not hide anybody's own page). */
export async function findUsernamesAmong(runner: QueryRunner, names: readonly string[]): Promise<string[]> {
  if (names.length === 0) return []
  const rows = await runner<{ username: string }[]>`SELECT username FROM users WHERE username = ANY(${[...names]}::text[]) ORDER BY username`
  return rows.map(row => row.username)
}

export async function isEmailTaken(runner: QueryRunner, email: string, exceptAccountId: string | null = null): Promise<boolean> {
  const [row] = await runner<{ taken: boolean }[]>`
    SELECT EXISTS (SELECT 1 FROM users WHERE lower(email) = ${email} AND id IS DISTINCT FROM ${exceptAccountId}) AS taken`
  return row?.taken ?? false
}

/** Creates the account with its (empty) profile and settings rows. */
export async function insertAccount(runner: QueryRunner, accountId: string, publicId: string, account: NewAccount): Promise<void> {
  await runner`
    INSERT INTO users (id, public_id, username, email, password_hash, role, status, must_change_password, created_by,
                       approved_at, password_changed_at, email_verified_at, expectations_pending)
    VALUES (${accountId}, ${publicId}, ${account.username}, ${account.email}, ${account.passwordHash}, ${account.role},
            ${account.status}, ${account.mustChangePassword}, ${account.createdBy},
            ${account.status === 'active' ? new Date() : null}, now(), ${account.emailVerified && account.email ? new Date() : null},
            ${account.role === 'user'})`
  await runner`INSERT INTO user_profiles (user_id, given_names, family_names) VALUES (${accountId}, ${account.givenNames}, ${account.familyNames})`
  await runner`INSERT INTO user_settings (user_id, locale) VALUES (${accountId}, ${account.locale})`
}

export async function updateProfile(runner: QueryRunner, accountId: string, changes: ProfileChanges): Promise<void> {
  await runner`
    UPDATE user_profiles SET given_names = ${changes.givenNames}, family_names = ${changes.familyNames}, nickname = ${changes.nickname}, phone = ${changes.phone},
      address = ${changes.address ? runner.json(convertToJsonValue(changes.address)) : null}, address_shared = ${changes.addressShared},
      birthday_day = ${changes.birthdayDay}, birthday_month = ${changes.birthdayMonth}, shirt_size = ${changes.shirtSize},
      pants_size = ${changes.pantsSize}, shoe_size = ${changes.shoeSize}, likes = ${changes.likes}, dislikes = ${changes.dislikes}
    WHERE user_id = ${accountId}`
}

export async function updateSettings(runner: QueryRunner, accountId: string, changes: SettingsChanges): Promise<void> {
  await runner`
    UPDATE user_settings SET locale = ${changes.locale}, max_gift_options = ${changes.maxGiftOptions}
     WHERE user_id = ${accountId}`
}

export async function updateDisplayPreferences(runner: QueryRunner, accountId: string, preferences: DisplayPreferences): Promise<void> {
  await runner`UPDATE user_settings SET display_preferences = ${runner.json(convertToJsonValue(preferences))} WHERE user_id = ${accountId}`
}

/** The member's initial budget (null: not set). */
export async function updateInitialBudget(runner: QueryRunner, accountId: string, initialBudget: number | null): Promise<void> {
  await runner`UPDATE user_settings SET initial_budget = ${initialBudget} WHERE user_id = ${accountId}`
}

export async function updateAvatar(runner: QueryRunner, accountId: string, imageId: string | null): Promise<void> {
  await runner`UPDATE user_profiles SET avatar_image_id = ${imageId} WHERE user_id = ${accountId}`
}

/** Accounts whose profile has no picture yet (they get the default one). */
export async function listAccountsWithoutAvatar(runner: QueryRunner, limit: number): Promise<{ id: string, username: string }[]> {
  return await runner<{ id: string, username: string }[]>`
    SELECT account.id, account.username FROM users account JOIN user_profiles profile ON profile.user_id = account.id
     WHERE profile.avatar_image_id IS NULL ORDER BY account.created_at LIMIT ${limit}`
}

export async function updateAdminNotes(runner: QueryRunner, accountId: string, adminNotes: string | null): Promise<void> {
  await runner`UPDATE users SET admin_notes = ${adminNotes} WHERE id = ${accountId}`
}

export async function approveAccount(runner: QueryRunner, accountId: string): Promise<void> {
  await runner`UPDATE users SET status = 'active', approved_at = now() WHERE id = ${accountId} AND status = 'pending'`
}

/** Locks the account row until the transaction ends (state changes that must not interleave). */
export async function lockAccount(runner: QueryRunner, accountId: string): Promise<void> {
  await runner`SELECT 1 FROM users WHERE id = ${accountId} FOR UPDATE`
}

export async function blockAccount(runner: QueryRunner, accountId: string, reason: string | null): Promise<void> {
  await runner`UPDATE users SET status = 'blocked', block_reason = ${reason} WHERE id = ${accountId} AND role = 'user'`
}

export async function activateAccount(runner: QueryRunner, accountId: string): Promise<void> {
  await runner`
    UPDATE users SET status = 'active', failed_logins = 0, locked_until = NULL, approved_at = COALESCE(approved_at, now()),
      block_reason = NULL
    WHERE id = ${accountId} AND role = 'user'`
}

export async function deleteAccount(runner: QueryRunner, accountId: string): Promise<void> {
  await runner`DELETE FROM users WHERE id = ${accountId} AND role = 'user'`
}

/** Rescales every initial budget after the site's currency changed (and the pre-16.6 values, should any remain). */
export async function rescaleAccountAmounts(runner: QueryRunner, factor: number, maximum: number): Promise<void> {
  await runner`
    UPDATE user_settings SET
      initial_budget = CASE WHEN initial_budget IS NULL THEN NULL
                            ELSE GREATEST(${-maximum}, LEAST(${maximum}, ROUND(initial_budget::numeric * ${factor}::numeric)))::bigint END,
      gift_budget = CASE WHEN gift_budget IS NULL THEN NULL
                         ELSE GREATEST(0, LEAST(${maximum}, ROUND(gift_budget::numeric * ${factor}::numeric)))::bigint END,
      starting_balance = GREATEST(${-maximum}, LEAST(${maximum}, ROUND(starting_balance::numeric * ${factor}::numeric)))::bigint
    WHERE initial_budget IS NOT NULL OR gift_budget IS NOT NULL OR starting_balance <> 0`
}

export type AccountStatusFilter = Account['status'] | 'all'

/** Member accounts for the admin panel (pending first), with how many gifts each one lists (16.14.1: a group once). */
export async function listMembersForAdmin(runner: QueryRunner, status: AccountStatusFilter, search: string | null): Promise<(Account & { giftCount: number })[]> {
  const pattern = search ? `%${search.replace(/[\\%_]/g, character => `\\${character}`)}%` : null
  const rows = await runner<(AccountRow & { giftCount: number })[]>`
    SELECT account.*, (SELECT count(DISTINCT COALESCE(gift.group_id, gift.id))::int FROM gifts gift
                        WHERE gift.owner_id = account.id AND gift.withdrawn_at IS NULL) AS gift_count
      FROM account_details account
     WHERE account.role = 'user' AND (${status} = 'all' OR account.status = ${status})
       ${pattern ? runner`AND (account.username ILIKE ${pattern} OR account.name ILIKE ${pattern} OR account.email ILIKE ${pattern})` : runner``}
     ORDER BY (account.status = 'pending') DESC, account.created_at DESC LIMIT 1000`
  return rows.map(row => ({ ...convertRowToAccount(row), giftCount: row.giftCount }))
}
