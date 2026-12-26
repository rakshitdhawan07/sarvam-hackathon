import type { Line } from "@/lib/types";

export default function Bubbles({ lines }: { lines: Line[] }) {
  return lines.map((l, i) => (
    <p key={i} className="bubble" data-who={l.who} lang={/[\u0900-\u097f]/.test(l.text) ? "hi" : "en"}>
      <b lang="en">{l.who === "reader" ? "You" : "Book"}</b> {l.text}
    </p>
  ));
}
