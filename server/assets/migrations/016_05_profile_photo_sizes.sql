-- 16.4: small copies of profile photos, every missing photo copy made again in the background, and one star as the
-- default wish. Additive only: no table, column, photo or row of 16.1 / 16.2 / 16.3 is removed or rewritten; ids
-- are never touched (every row and every stored file keeps its own). Only "done" marks of the photo copies are
-- cleared and one column default changes (rows already saved keep their value).

-------------------------------------------------------------------------------------------------------------
-- Profile photos (256 × 256) get two copies, 16 and 64 px a side: a page shows the 16 px one at once, then the 64 px
-- one, then the photo. The same list of copies keeps the gift photos' 256, 512 and 1024.
ALTER TABLE images DROP CONSTRAINT images_variants_check;
ALTER TABLE images ADD CONSTRAINT images_variants_check CHECK (variants <@ ARRAY[16, 64, 256, 512, 1024]::smallint[]);

-------------------------------------------------------------------------------------------------------------
-- Every photo missing a copy goes back to the background job (one photo at a time; the photo itself serves meanwhile):
-- profile photos without their 16 and 64 px copies, and gift photos still without 256, 512 or 1024 — also those the
-- job had given up on after five failures (five more tries). Nothing stored changes here.
UPDATE images SET variants_done_at = NULL, variants_attempts = 0
 WHERE (kind = 'avatar' AND NOT (variants @> ARRAY[16, 64]::smallint[]))
    OR (kind <> 'avatar' AND NOT (variants @> ARRAY[256, 512, 1024]::smallint[]));

-------------------------------------------------------------------------------------------------------------
-- A new gift is wanted with one star unless the person chooses more (it was two). Gifts already saved keep theirs.
ALTER TABLE gifts ALTER COLUMN priority SET DEFAULT 1;
