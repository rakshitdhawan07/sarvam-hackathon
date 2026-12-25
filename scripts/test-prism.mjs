// Checks Prism against labelled Hinglish, Hindi and English retellings.
// Run `npm run dev` first, then: node scripts/test-prism.mjs
import { readFileSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const samples = JSON.parse(readFileSync(new URL("../samples/retellings.json", import.meta.url)));
const statements = [
  "Franklin admired the writing in the Spectator and wanted to imitate it.",
  "He wrote short notes on each sentence and set them aside for a few days.",
  "He then rebuilt the essays in his own words without looking at the book.",
  "He compared his version with the original to find and correct his mistakes.",
];
const ideas = statements.map((statement, i) => ({ id: `idea_${i + 1}`, statement, quote: "" }));

const results = [];
for (let i = 0; i < samples.length; i += 5) {
  results.push(
    ...(await Promise.all(
      samples.slice(i, i + 5).map(async (s) => {
        const r = await fetch(`${base}/api/judge`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ retelling: s.text, ideas }),
        });
        const data = await r.json();
        if (!r.ok) throw new Error(data.error);
        return { ...s, marks: data.marks };
      }),
    )),
  );
}

const tally = { right: 0, unsure: 0, missedRecall: 0, falseCredit: 0 };
for (const { text, expect, marks } of results) {
  marks.forEach((m, i) => {
    const said = expect[i] === 1;
    const kind =
      m.mark === "unsure" ? "unsure"
      : (m.mark === "remembered") === said ? "right"
      : said ? "missedRecall" : "falseCredit";
    tally[kind]++;
    if (kind !== "right") console.log(`${kind.padEnd(13)} p=${m.probability.toFixed(2)} idea ${i + 1} | ${text}`);
  });
}
console.log(tally, `out of ${results.length * statements.length} judgements`);
