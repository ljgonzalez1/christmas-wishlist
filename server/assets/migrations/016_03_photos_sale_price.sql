-- 16.3: several photos per item, a price with discount and every size of each gift photo. Additive only: no table,
-- column or row of 16.1 / 16.2 is removed and every existing gift stays exactly as it was (one photo, no discounted
-- price); the only update asks the background job for the photo copies that are missing.

-------------------------------------------------------------------------------------------------------------
-- A price with discount: an offer found at the gift's link, so it needs the link and the (normal) price and is
-- below it. Shown to givers as information only: what a giver spends and every budget count the price (or what the
-- giver says they really paid), never this one. Per unit, like the price.
ALTER TABLE gifts ADD COLUMN sale_price bigint;
ALTER TABLE gifts ADD CONSTRAINT gifts_sale_price CHECK (
  sale_price IS NULL
  OR (kind = 'item' AND url IS NOT NULL AND price IS NOT NULL AND sale_price BETWEEN 1 AND 999999999999 AND sale_price < price));

-------------------------------------------------------------------------------------------------------------
-- More photos of an item (up to 7 with the main one). The main photo stays where it always was (gifts.photo_id: the
-- one every list shows); these are the others, in the order the owner chose (1 = right after the main one).
CREATE TABLE gift_photos (
  gift_id     uuid NOT NULL REFERENCES gifts(id) ON DELETE CASCADE,
  image_id    text NOT NULL UNIQUE REFERENCES images(id) ON DELETE CASCADE,
  position    smallint NOT NULL CHECK (position BETWEEN 1 AND 6),
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (gift_id, position)
);

-- However a row goes (the photo removed, its gift deleted or discarded at the end of the season, its owner's account
-- deleted), its photo is released: the housekeeping deletes photos nothing uses any more. A photo that stays (moved
-- to another place of the same gift) is marked in use again by the same transaction.
CREATE FUNCTION gift_photos_release() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE images SET in_use = false WHERE id = OLD.image_id;
  RETURN NULL;
END $$;
CREATE TRIGGER gift_photos_release_trg AFTER DELETE ON gift_photos FOR EACH ROW EXECUTE FUNCTION gift_photos_release();

-------------------------------------------------------------------------------------------------------------
-- Gift photos have every copy now (256, 512 and 1024, stretched without deforming when the photo is smaller): the
-- photos whose copies were made before get the missing ones from the background job. Nothing stored changes here,
-- only the "done" mark is cleared so the job looks at them again.
UPDATE images SET variants_done_at = NULL, variants_attempts = 0
 WHERE kind <> 'avatar' AND NOT (variants @> ARRAY[256, 512, 1024]::smallint[]);

SELECT attach_clean_text_triggers();
