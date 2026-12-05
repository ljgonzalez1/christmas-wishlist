import type { QueryRunner } from '#server/core/database/connection'

/**
 * Gifts without a price keep none (GREATEST/LEAST would otherwise turn NULL into 1). The price with discount is
 * rounded in the same statement and stays below the new price (dropped when no amount below it is left; GREATEST
 * skips NULL, hence the CASE). What givers said they really paid follows the same factor.
 */
export async function rescaleGiftPrices(runner: QueryRunner, factor: number, maximum: number): Promise<void> {
  await runner`
    UPDATE gifts SET price = GREATEST(1, LEAST(${maximum}, ROUND(price::numeric * ${factor}::numeric)))::bigint,
                     sale_price = CASE WHEN sale_price IS NULL THEN NULL ELSE
                       NULLIF(LEAST(GREATEST(1, LEAST(${maximum}, ROUND(price::numeric * ${factor}::numeric)))::bigint - 1,
                                    GREATEST(1, ROUND(sale_price::numeric * ${factor}::numeric))::bigint), 0) END
     WHERE price IS NOT NULL`
  await runner`UPDATE gift_reservations SET paid_amount = LEAST(${maximum}, ROUND(paid_amount::numeric * ${factor}::numeric))::bigint WHERE paid_amount IS NOT NULL`
  await runner`UPDATE held_reservations SET paid_amount = LEAST(${maximum}, ROUND(paid_amount::numeric * ${factor}::numeric))::bigint WHERE paid_amount IS NOT NULL`
}

/**
 * Money and gift card ranges first, then pledges and card amounts (rounded the same way, so each stays inside),
 * including the card amounts set aside for a blocked giver until they are unblocked. 16.14.0: an amount given with a
 * pack is the total of its units (1 for a gift card on its own), each inside the range.
 */
export async function rescaleMoneyRequests(runner: QueryRunner, factor: number, maximum: number): Promise<void> {
  await runner`
    UPDATE gifts SET amount_min = LEAST(${maximum}, ROUND(amount_min::numeric * ${factor}::numeric))::bigint,
                     amount_max = GREATEST(1, LEAST(${maximum}, ROUND(amount_max::numeric * ${factor}::numeric)))::bigint
     WHERE kind IN ('money', 'giftcard')`
  await runner`
    UPDATE money_pledges pledge SET amount = LEAST(gift.amount_max, GREATEST(gift.amount_min, ROUND(pledge.amount::numeric * ${factor}::numeric)::bigint))
      FROM gifts gift WHERE gift.id = pledge.gift_id`
  await runner`
    UPDATE gift_reservations card SET amount = LEAST(gift.amount_max * card.quantity, GREATEST(gift.amount_min * card.quantity, ROUND(card.amount::numeric * ${factor}::numeric)::bigint))
      FROM gifts gift WHERE gift.id = card.gift_id AND card.amount IS NOT NULL`
  await runner`
    UPDATE held_reservations held SET amount = LEAST(gift.amount_max * held.quantity, GREATEST(gift.amount_min * held.quantity, ROUND(held.amount::numeric * ${factor}::numeric)::bigint))
      FROM gifts gift WHERE gift.id = held.gift_id AND held.amount IS NOT NULL AND gift.kind IN ('money', 'giftcard')`
}
