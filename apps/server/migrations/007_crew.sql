-- V2 P7: open matchmaking and the house crews.
-- Crew drivers are ordinary users with a crew tag: they hold CR, race, rank and show up in RANKINGS like anyone.
-- The Worker seeds them (about 200) from @redline/shared's crew list the first time the matchmaker or the cron
-- needs them, so this migration only adds the columns.

-- A house crew driver's tag ("NIGHTSHIFT"); null for every person.
ALTER TABLE users ADD COLUMN crew TEXT;
CREATE INDEX users_crew ON users (crew);

-- A crew seat in a saved race: the AI level it drove at, so a replay drives it the same way. Null for a person.
ALTER TABLE race_entries ADD COLUMN ai TEXT;
