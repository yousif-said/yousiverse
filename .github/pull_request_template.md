## What changed

<!-- What a person using the app, or the next developer, will notice. -->

## Why

## How it was verified

<!-- Commands run and what was looked at by hand. Say what could not be checked. -->

- [ ] `bun run lint`, `bun run typecheck`, `bun run test` pass
- [ ] `bun run e2e` passes (or: not affected, because …)

## Checklist

Delete the lines that do not apply.

- [ ] Tests added or updated for the behavior that changed
- [ ] `PRODUCT.md` updated (feature shipped, or its scope changed)
- [ ] Looked at in night and day, and at phone width (390px)
- [ ] Works by keyboard; nothing is shown by color alone
- [ ] Anything that returns a person's content goes through `visibility.ts`, with a test
- [ ] A new page is in `INSIDE` in `e2e/wall.spec.ts`; no new public procedure
- [ ] New provider calls fit the budgets table in `CLAUDE.md`
- [ ] Migration adds only (nothing the deployed code still uses is removed or renamed)
- [ ] New environment variable added to `.env.example` and to Vercel
- [ ] No secrets, `.env` files, or build output in the diff

## After merging

<!-- Dashboard steps, things to try on production, or "nothing". -->
