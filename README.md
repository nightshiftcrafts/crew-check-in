# Crew Check-In

Field-crew callout confirmations.

- Public landing: `/`
- Lead board: `/lead/<lead-token>`, or enter the lead passphrase on `/`
- Crew group link: `/c/<calloutId>`
- Private check-in link: `/c/<calloutId>?m=<memberToken>`

Crew RSVP needs no sign-in. Each person updates their own reply with their private check-in link. Running Late can include a quick ETA and an optional note. The shared group link cannot change someone else's reply. The lead board, saved crew roster, templates, and roster edits require the private lead link.

A sample callout, **CES 2027 — Floor Setup**, is preloaded with 5 crew names.

## Local

```bash
npm install
npm run dev
```

Local data lives in `.pglite/`. The local lead token is created in `.pglite/lead-token`. Published deploys use Postgres via `DATABASE_URL` and `LEAD_TOKEN`.
