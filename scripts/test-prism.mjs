// Checks Prism against labelled Hinglish, Hindi and English retellings.
// retellings.json was used to choose the wording; holdout.json was not.
// Run `npm run dev` first, then: node scripts/test-prism.mjs
import { readFileSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3000";

async function judge(text, ideas) {
  const r = await fetch(`${base}/api/judge`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ retelling: text, ideas }),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error);
  return data.marks;
}

for (const file of ["retellings.json", "holdout.json"]) {
  const { statements, samples } = JSON.parse(readFileSync(new URL(`../samples/${file}`, import.meta.url)));
  const ideas = statements.map((statement, i) => ({ id: `idea_${i + 1}`, statement, quote: "" }));
  const tally = { right: 0, unsure: 0, missedRecall: 0, falseCredit: 0 };
  console.log(`\n${file}`);
  for (let i = 0; i < samples.length; i += 5) {
    const batch = samples.slice(i, i + 5);
    const marks = await Promise.all(batch.map((s) => judge(s.text, ideas)));
    batch.forEach(({ text, expect }, b) =>
      marks[b].forEach((m, k) => {
        const said = expect[k] === 1;
        const kind =
          m.mark === "unsure" ? "unsure"
          : (m.mark === "remembered") === said ? "right"
          : said ? "missedRecall" : "falseCredit";
        tally[kind]++;
        if (kind !== "right") console.log(`  ${kind.padEnd(13)} p=${m.probability.toFixed(2)} idea ${k + 1} | ${text}`);
      }),
    );
  }
  console.log(" ", tally, `out of ${samples.length * statements.length}`);
}
