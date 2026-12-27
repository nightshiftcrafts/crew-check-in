# Crew Check-In

v0.1 prototype for work-crew callout confirmations.

- Lead board: `/`
- Crew group link: `/c/<calloutId>`
- Personal link: `/c/<calloutId>?m=<memberId>`

A sample callout, **CES 2027 — Floor Setup**, is preloaded with 5 crew names.

## Local

```bash
npm install
npm run dev
```

Local data lives in `.pglite/`. Published deploys use Postgres via `DATABASE_URL`.
