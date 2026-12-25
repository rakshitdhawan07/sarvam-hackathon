// Rings every reader whose book is due, as the scheduler does on the live site.
// Run `npm run dev` first, then: node --env-file=.env.local scripts/ring-due.mjs
const base = process.env.BASE_URL ?? "http://localhost:3000";
const r = await fetch(`${base}/api/cron/due`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
console.log(r.status, await r.json());
