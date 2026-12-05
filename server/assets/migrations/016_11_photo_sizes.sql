-- 16.10.2: two smaller copies of every gift photo, 64 and 128 px a side, so a photo appears at once and sharpens
-- step by step (64, 128, 256, 512, 1024, the photo). Additive only: no table, column, photo or row is removed or
-- rewritten; ids are never touched. The list of copy sizes accepts 128, and gift photos without the new copies go
-- back to the background job (it adds only the copies that are missing; the next larger copy serves meanwhile).

-------------------------------------------------------------------------------------------------------------
-- Every copy size a photo may have: profile photos 16 and 64 px, gift photos 64, 128, 256, 512 and 1024 px.
ALTER TABLE images DROP CONSTRAINT images_variants_check;
ALTER TABLE images ADD CONSTRAINT images_variants_check CHECK (variants <@ ARRAY[16, 64, 128, 256, 512, 1024]::smallint[]);

-------------------------------------------------------------------------------------------------------------
-- Gift photos (and extra gifts' photos) without their 64 and 128 px copies: made again in the background, a few
-- every minute (five more tries for those the job had given up on). Nothing stored changes here.
UPDATE images SET variants_done_at = NULL, variants_attempts = 0
 WHERE kind <> 'avatar' AND NOT (variants @> ARRAY[64, 128]::smallint[]);
