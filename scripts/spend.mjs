// Shows estimated credits used, against the limits.
// Run: node --env-file=.env.local scripts/spend.mjs (set BASE_URL for the live site)
const base = process.env.BASE_URL ?? "http://localhost:3000";
const r = await fetch(`${base}/api/cron/spend`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
console.log(r.status, await r.json());
