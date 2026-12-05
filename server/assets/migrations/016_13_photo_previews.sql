-- 16.11.2: every gift photo gets a tiny preview (about 20 px, a few hundred bytes of WebP written as base64url) that
-- travels inside the photo's address, so a page shows something at once — from the server's HTML, the installed
-- app's saved copies or the network — before any size of the photo is downloaded. Additive only: one new empty
-- column; no row, id, photo or copy is changed or removed. Gift photos without a preview go back to the background
-- job, which only adds what is missing (with every copy already made, it reads the 64 px copy, not the photo).

-------------------------------------------------------------------------------------------------------------
ALTER TABLE images ADD COLUMN preview text CONSTRAINT images_preview_check CHECK (preview IS NULL OR (char_length(preview) BETWEEN 8 AND 2000 AND preview ~ '^[A-Za-z0-9_-]+$'));

-------------------------------------------------------------------------------------------------------------
-- Gift photos (and extra gifts' photos) without a preview: made in the background, a few dozen every minute.
UPDATE images SET variants_done_at = NULL, variants_attempts = 0 WHERE kind <> 'avatar' AND preview IS NULL;
