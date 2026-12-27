import type { JudgedIdea } from "@/lib/types";

export const unaided = (marks: JudgedIdea[]) => marks.filter((m) => m.mark === "remembered").length;

/** One bar per idea, filled if it was recalled unaided. Decorative: say the same in text nearby. */
export default function Bars({ label, marks }: { label: string; marks: JudgedIdea[] }) {
  return (
    <div className="bars" aria-hidden="true">
      <span>{label}</span>
      <div>{marks.map((m) => <i key={m.id} data-kept={m.mark === "remembered"} />)}</div>
    </div>
  );
}
