# Crew Check-In

v0.1 prototype for work-crew callout confirmations.

- Public landing: `/`
- Lead board: `/lead/<lead-token>`
- Crew group link: `/c/<calloutId>`
- Personal link: `/c/<calloutId>?m=<memberId>`

Crew RSVP needs no sign-in. The lead board and roster edits require the private lead link.

A sample callout, **CES 2027 — Floor Setup**, is preloaded with 5 crew names.

## Local

```bash
npm install
npm run dev
```

Local data lives in `.pglite/`. The local lead token is created in `.pglite/lead-token`. Published deploys use Postgres via `DATABASE_URL` and `LEAD_TOKEN`.
