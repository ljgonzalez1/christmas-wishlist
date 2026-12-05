-- 16.3.2: one more place to find an item, both optional: another link and another shop. Additive only: two empty
-- columns and their checks; no table, column or row of 16.1 / 16.2 / 16.3 is changed or removed, every gift stays
-- exactly as it was.

-- Like the main link and shop: a web address of at most 2048 characters, a shop name of at most 80. Only items have
-- them (money has no shop, a gift card's company is its own shop). Any price with discount stays the main link's.
ALTER TABLE gifts ADD COLUMN alt_url text CHECK (alt_url IS NULL OR (char_length(alt_url) <= 2048 AND alt_url ~ '^https?://'));
ALTER TABLE gifts ADD COLUMN alt_store text CHECK (alt_store IS NULL OR char_length(alt_store) <= 80);
ALTER TABLE gifts ADD CONSTRAINT gifts_alternative_store CHECK (kind = 'item' OR (alt_url IS NULL AND alt_store IS NULL));
