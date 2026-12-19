-- Kami cars open with the best rank a driver has ever reached, and stay open: that rank lives here.
-- Filled in as drivers sign in or join a race (their rank now counts too). Crew drivers hold every rank.
ALTER TABLE users ADD COLUMN peak_rank TEXT;
UPDATE users SET peak_rank = 'WANTED' WHERE crew IS NOT NULL;
