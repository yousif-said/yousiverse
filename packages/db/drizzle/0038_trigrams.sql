-- Letter triples, for finding a stored title by a misspelled name. A trusted extension: the
-- database's owner can add it, on Neon and in the Postgres image alike.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
