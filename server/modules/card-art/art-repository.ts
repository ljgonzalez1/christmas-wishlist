import { convertToJsonValue, type QueryRunner } from '#server/core/database/connection'
import type { GiftKind } from '#shared/constants/statuses'
import type { BrandOutcome } from './brand/brand-extractor'

/** What the site of a gift card gave (kept to draw the card again without another visit). */
export interface StoredBrand {
  name: string | null
  palette: string[]
  baseColor: string | null
}

/** A gift whose picture is due, with what is known about its company. */
export interface ArtJob {
  giftId: string
  ownerId: string
  kind: GiftKind
  url: string | null
  photoId: string | null
  queueRound: number
  attempts: number
  brandUrl: string | null
  brandOutcome: BrandOutcome | null
  brand: StoredBrand | null
  brandLogo: Buffer | null
  drawnFrom: string | null
}

export interface BrandReading {
  url: string
  outcome: BrandOutcome
  brand: StoredBrand
  logo: Buffer | null
}

/** What a new gift already shows (its kind's shared picture, attached on creation) or null when it still has none. */
export interface InitialArt {
  drawnFrom: string
  artVersion: string
}

/** A new money gift or gift card; queued when the job still has to draw it (no picture yet, or its company's). */
export async function insertGiftArt(runner: QueryRunner, giftId: string, initial: InitialArt | null, isQueued: boolean): Promise<void> {
  await runner`
    INSERT INTO gift_art (gift_id, drawn_from, drawn_at, art_version, queued_at)
    VALUES (${giftId}, ${initial?.drawnFrom ?? null}, ${initial ? new Date() : null}, ${initial?.artVersion ?? null}, ${isQueued ? new Date() : null})
    ON CONFLICT (gift_id) DO NOTHING`
}

export async function queueGiftArt(runner: QueryRunner, giftId: string): Promise<void> {
  await runner`
    INSERT INTO gift_art (gift_id, queued_at) VALUES (${giftId}, now())
    ON CONFLICT (gift_id) DO UPDATE SET queued_at = now(), queue_round = gift_art.queue_round + 1, attempts = 0`
}

/** Every gift card again (the admin turned the company colors on or off, or changed what the link may be). */
export async function queueAllGiftCards(runner: QueryRunner): Promise<number> {
  const rows = await runner`
    UPDATE gift_art SET queued_at = now(), queue_round = queue_round + 1, attempts = 0
    FROM gifts WHERE gifts.id = gift_art.gift_id AND gifts.kind = 'giftcard'
    RETURNING gift_art.gift_id`
  return rows.count
}

/** At start-up: rows for money and gift cards that have none, and anything drawn with other drawings. */
export async function queueOutdatedArt(runner: QueryRunner, artVersion: string): Promise<void> {
  await runner`
    INSERT INTO gift_art (gift_id, queued_at)
    SELECT id, now() FROM gifts WHERE kind IN ('money', 'giftcard')
    ON CONFLICT (gift_id) DO NOTHING`
  await runner`
    UPDATE gift_art SET queued_at = now(), queue_round = queue_round + 1, attempts = 0
    WHERE queued_at IS NULL AND art_version IS DISTINCT FROM ${artVersion}`
}

/** Takes the gift waiting longest, held for this process until the lease ends (several processes never draw one twice). */
export async function claimNextArtJob(runner: QueryRunner, leaseSeconds: number): Promise<ArtJob | null> {
  const [job] = await runner<ArtJob[]>`
    WITH next AS (
      SELECT gift_id FROM gift_art
      WHERE queued_at <= now() AND (lease_until IS NULL OR lease_until < now())
      ORDER BY queued_at LIMIT 1 FOR UPDATE SKIP LOCKED
    )
    UPDATE gift_art AS art SET lease_until = now() + make_interval(secs => ${leaseSeconds})
    FROM next, gifts AS gift
    WHERE art.gift_id = next.gift_id AND gift.id = art.gift_id
    RETURNING art.gift_id, gift.owner_id, gift.kind, gift.url, gift.photo_id, art.queue_round, art.attempts, art.brand_url,
      art.brand_outcome, art.brand, art.brand_logo, art.drawn_from`
  return job ?? null
}

export async function saveBrandReading(runner: QueryRunner, giftId: string, reading: BrandReading): Promise<void> {
  await runner`
    UPDATE gift_art SET brand_url = ${reading.url}, brand_outcome = ${reading.outcome}, brand = ${runner.json(convertToJsonValue(reading.brand))},
      brand_logo = ${reading.logo}, brand_read_at = now()
    WHERE gift_id = ${giftId}`
}

export interface DrawnArt {
  drawnFrom: string
  artVersion: string
  /** A new picture was put on the gift (it changes the version browsers watch) */
  isDrawn: boolean
}

/**
 * Done: nothing left to do unless it was queued again meanwhile (then it stays queued for another round), or a
 * later visit was asked for (a site that did not answer: the card is generic until then).
 */
export async function finishArtJob(runner: QueryRunner, job: ArtJob, drawn: DrawnArt, retrySeconds: number | null): Promise<void> {
  await runner`
    UPDATE gift_art SET drawn_from = ${drawn.drawnFrom}, art_version = ${drawn.artVersion}, lease_until = NULL,
      drawn_at = CASE WHEN ${drawn.isDrawn} THEN now() ELSE drawn_at END,
      attempts = CASE WHEN ${retrySeconds}::int IS NULL THEN 0 ELSE LEAST(attempts + 1, 100) END,
      queued_at = CASE
        WHEN queue_round <> ${job.queueRound} THEN queued_at
        WHEN ${retrySeconds}::int IS NULL THEN NULL
        ELSE now() + make_interval(secs => ${retrySeconds}::int) END
    WHERE gift_id = ${job.giftId}`
}

/** Failed or worth another visit later: tried again after the delay, given up (NULL) after too many attempts. */
export async function postponeArtJob(runner: QueryRunner, job: ArtJob, delaySeconds: number | null): Promise<void> {
  await runner`
    UPDATE gift_art SET lease_until = NULL, attempts = LEAST(attempts + 1, 100),
      queued_at = CASE
        WHEN queue_round <> ${job.queueRound} THEN queued_at
        WHEN ${delaySeconds}::int IS NULL THEN NULL
        ELSE now() + make_interval(secs => ${delaySeconds}::int) END
    WHERE gift_id = ${job.giftId}`
}

/**
 * Puts the new picture on the gift, if it still exists and is still of that kind.
 * @returns the picture it had (to delete it), or false when the gift is gone
 */
export async function swapGiftPicture(runner: QueryRunner, giftId: string, kind: GiftKind, photoId: string): Promise<string | null | false> {
  const [current] = await runner<{ photoId: string | null }[]>`SELECT photo_id FROM gifts WHERE id = ${giftId} AND kind = ${kind} FOR UPDATE`
  if (!current) return false
  await runner`UPDATE gifts SET photo_id = ${photoId} WHERE id = ${giftId}`
  await runner`UPDATE images SET in_use = true WHERE id = ${photoId}`
  return current.photoId
}

/** Changes whenever any picture is drawn again (the browsers ask for it to know when to refresh their lists). */
export async function readArtVersion(runner: QueryRunner): Promise<string> {
  const [row] = await runner<{ version: string | null }[]>`SELECT max(drawn_at)::text AS version FROM gift_art`
  return row?.version ?? ''
}
