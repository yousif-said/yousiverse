# Database

Rules for the schema and migrations. The repo-wide rules are in the root `CLAUDE.md`.

## Schema

- Write columns in camelCase and let Drizzle's `casing: "snake_case"` name them; never pass a column name by hand. Tables are plural snake_case.
- Primary keys are `uuid().primaryKey().defaultRandom()`. A detail table (`movies`, `tv_shows`) uses its parent's id as its primary key.
- Every foreign key states its `onDelete`.
- Timestamps use `timestamp({ withTimezone: true })`; calendar dates with no time use `date()`.
- A fixed set of values is a `pgEnum` built from an exported `as const` array, so the type and the database agree.
- Rules about uniqueness are database constraints, not only checks in code.
- Use `text`, not `varchar`. Store quantities as integers in their smallest unit (minutes, quarter points), never floats.
- Index what is looked up: a foreign key that queries filter or join on gets its own index unless a unique constraint already starts with it.
- Postgres extensions are created by a hand-written migration (`drizzle-kit generate --custom`), before the migration that first uses them: `pg_trgm` in `0038_trigrams.sql`, for the index that search uses to find stored titles by a misspelled name.
- One PR never edits a migration that has merged. Run `bun run db:generate` after changing the schema and commit what it writes.
