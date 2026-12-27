import type { JudgedIdea } from "@/lib/types";

const unaided = (marks: JudgedIdea[]) => marks.filter((m) => m.mark === "remembered").length;

/** "1 of 4", kept on one line. */
const share = (marks: JudgedIdea[]) => `${unaided(marks)}\u00a0of\u00a0${marks.length}`;

/** The bars in words. `later` says when the second call was. */
export function Tally({ first, now, later }: { first: JudgedIdea[]; now?: JudgedIdea[] | null; later: string }) {
  return (
    <p>
      Right after reading, you recalled {share(first)} {first.length === 1 ? "idea" : "ideas"} on your own.
      {now && ` ${later}, ${share(now)}.`}
    </p>
  );
}

/** One bar per idea, filled if it was recalled unaided. Decorative: say the same in text nearby. */
export default function Bars({ label, marks }: { label: string; marks: JudgedIdea[] }) {
  return (
    <div className="bars" aria-hidden="true">
      <span>{label}</span>
      <div>{marks.map((m) => <i key={m.id} data-kept={m.mark === "remembered"} />)}</div>
    </div>
  );
}
