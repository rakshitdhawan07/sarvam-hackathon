// Reads page photos and prints the text and ideas found.
// Run `npm run dev` first, then: node scripts/test-page.mjs photo1.jpg photo2.jpg
import { readFileSync } from "node:fs";
import { basename, extname } from "node:path";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const types = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".pdf": "application/pdf" };
const files = process.argv.slice(2);
if (!files.length) throw new Error("Pass one or more photos.");

await Promise.all(
  files.map(async (path) => {
    const form = new FormData();
    form.set("page", new File([readFileSync(path)], basename(path), { type: types[extname(path).toLowerCase()] }));
    const started = Date.now();
    const r = await fetch(`${base}/api/pages`, { method: "POST", body: form });
    const data = await r.json();
    console.log(`\n=== ${basename(path)} (${((Date.now() - started) / 1000).toFixed(1)}s)`);
    if (!r.ok) return console.log("FAILED:", data.error);
    console.log(data.text, "\n\nPrinted page number:", data.pageNumber, "\nIdeas:", data.ideas, "\nDiscarded, quote not on page:", data.discarded);
  }),
);
