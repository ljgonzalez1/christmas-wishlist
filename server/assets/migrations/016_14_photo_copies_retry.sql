-- 16.12.0: the names of the 16, 64 and 128 px copies of photos were refused by the storage's key rules, so since
-- 16.10.2 the background job could not save any copy of a photo that needed one (and gave up after 5 attempts):
-- every size was answered with the whole photo. With the rule fixed, the photos it gave up on are tried again.
-- Data-safe: only the attempt counter of photos whose copies are not done goes back to 0 (no row, id, photo, copy or
-- preview is changed or removed).

-------------------------------------------------------------------------------------------------------------
UPDATE images SET variants_attempts = 0 WHERE variants_done_at IS NULL;
