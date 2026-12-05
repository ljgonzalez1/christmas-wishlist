-- Data an installed release already holds before an upgrade (written against the released migrations)
\set ON_ERROR_STOP 1
INSERT INTO users (id, public_id, username, email, password_hash, role, status, last_login_at, must_change_password) VALUES
 ('00000000-0000-4000-8000-000000000001', 'a00000000001', 'admin', 'admin@example.com', '$2b$10$abcdefghijklmnopqrstuuR6dJmCh1mYV1b0b1b1b1b1b1b1b1b1a', 'admin', 'active', now() - interval '3 days', false),
 ('00000000-0000-4000-8000-000000000002', 'a00000000002', 'ana', 'ana@example.com', '$2b$10$abcdefghijklmnopqrstuuR6dJmCh1mYV1b0b1b1b1b1b1b1b1b1a', 'user', 'active', now() - interval '1 day', false),
 ('00000000-0000-4000-8000-000000000003', 'a00000000003', 'beto', 'beto@example.com', '$2b$10$abcdefghijklmnopqrstuuR6dJmCh1mYV1b0b1b1b1b1b1b1b1b1a', 'user', 'active', now() - interval '2 days', true),
 ('00000000-0000-4000-8000-000000000004', 'a00000000004', 'caro', NULL, '$2b$10$abcdefghijklmnopqrstuuR6dJmCh1mYV1b0b1b1b1b1b1b1b1b1a', 'user', 'pending', NULL, false);
INSERT INTO user_profiles (user_id, given_names) VALUES
 ('00000000-0000-4000-8000-000000000002', 'Ana'), ('00000000-0000-4000-8000-000000000003', 'Beto'), ('00000000-0000-4000-8000-000000000004', 'Caro');
INSERT INTO settings (key, value) VALUES ('registration_mode', '"request"'), ('gift_field_modes', '{"item": {"link": "optional"}}');
-- 16.1: one bucket for every file (store_files without a bucket), the network settings of 16 (one API path)
INSERT INTO store_files (key, purpose, label, bytes, expires_at) VALUES
 ('_logs/3f2b8c1e-9a4d-4c7b-8e21-5d6f7a8b9c0d.log', 'log', 'lista.log', 1024, now() + interval '1 day');
INSERT INTO store_files (key, purpose, label, bytes) VALUES ('_art/money-0123456789abcdef.webp', 'art', 'money', 50000);
INSERT INTO settings (key, value) VALUES ('network', '{"frontendOrigins": ["https://regalos.example.com"], "apiOrigins": ["*"], "apiPath": "/api-mia/1234", "cdnOrigins": ["https://cdn.example.com"], "cdnPath": "/el-cdn/datos", "corsMode": "auto", "corsOrigins": [], "trustedProxies": {"frontend": ["private"], "api": ["private"], "cdn": ["private"]}, "cookieDomain": "", "userPathTemplate": "/me/${USERNAME}/"}');
-- 16.1: a gift with its one photo and a link (16.3 adds more photos and a price with discount beside them)
INSERT INTO images (id, user_id, kind, width, height, bytes, in_use) VALUES ('photo-fixture-0000001', (SELECT id FROM users WHERE username = 'ana'), 'gift', 10, 10, 10, true);
INSERT INTO gifts (id, owner_id, name, price, url, photo_id) VALUES
 ('16100000-0000-4000-8000-000000000001', (SELECT id FROM users WHERE username = 'ana'), 'Mochila', 50000, 'https://tienda.example/mochila', 'photo-fixture-0000001');
-- 16.1: a gift saved with the old default wish (two stars) and second-hand accepted; a profile photo (256 × 256)
INSERT INTO gifts (id, owner_id, name, secondhand_ok) VALUES
 ('16100000-0000-4000-8000-000000000002', (SELECT id FROM users WHERE username = 'ana'), 'Bicicleta', true);
INSERT INTO images (id, user_id, kind, width, height, bytes, in_use) VALUES ('avatar-fixture-00001', (SELECT id FROM users WHERE username = 'ana'), 'avatar', 256, 256, 900, true);
UPDATE user_profiles SET avatar_image_id = 'avatar-fixture-00001' WHERE user_id = (SELECT id FROM users WHERE username = 'ana');
-- 16.6: the budget and the opening balance become one initial budget (admin: neither; ana: both, the budget wins;
-- beto: only an opening balance, negative)
INSERT INTO user_settings (user_id, gift_budget, starting_balance)
  SELECT id, CASE username WHEN 'ana' THEN 150000 END, CASE username WHEN 'ana' THEN 30000 WHEN 'beto' THEN -5000 ELSE 0 END
    FROM users WHERE role = 'user' AND username IN ('ana', 'beto')
  ON CONFLICT (user_id) DO UPDATE SET gift_budget = EXCLUDED.gift_budget, starting_balance = EXCLUDED.starting_balance;
