-- Crews renamed: One Chance, Burning Rubber, Money Mob, Money Shifters, Bears and RC3 (Deadline and Red Eye stay).
-- users.crew holds the tag; the drivers and their races don't change.
UPDATE users SET crew = 'ONE_CHANCE' WHERE crew = 'NIGHTSHIFT';
UPDATE users SET crew = 'BURNING_RUBBER' WHERE crew = 'BACKLOT';
UPDATE users SET crew = 'MONEY_MOB' WHERE crew = 'OVERPASS';
UPDATE users SET crew = 'MONEY_SHIFTERS' WHERE crew = 'GRAVEYARD';
UPDATE users SET crew = 'BEARS' WHERE crew = 'DRYDOCK';
UPDATE users SET crew = 'RC3' WHERE crew = 'LOWTIDE';
