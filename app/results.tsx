import type { ReactNode } from "react";
import type { JudgedIdea, Line, Link, Mark, Page } from "@/lib/types";
import Bubbles from "./bubbles";
import Recap from "./recap";

const MARK_LABEL: Record<Mark, string> = {
  remembered: "Remembered on your own",
  nudged: "Came back with a nudge",
  unsure: "Not sure I heard this",
  not_mentioned: "Didn't come up",
};

type Props = {
  page: Page;
  marks: JudgedIdea[];
  lines: Line[];
  /** An idea here that another of the reader's books shares. */
  link: Link | null;
  error: string;
  onCorrect: (id: string) => void;
  onCheckAgain: () => void;
  /** The way out when the answers can't be checked. */
  onLeave: () => void;
  children: ReactNode;
};

/** The page as you remembered it: what stayed is highlighted in the book's own words. */
export default function Results({ page, marks, lines, link, error, onCorrect, onCheckAgain, onLeave, children }: Props) {
  return (
    <div className="results">
      {marks.length ? (
        <>
          <header className="results-head">
            <h1>What stayed with you</h1>
            <p>{page.book}, {page.where}</p>
            <Recap ideas={page.ideas} marks={marks} lines={lines} />
          </header>
          <ul className="ideas">
            {marks.map((m, i) => {
              const idea = page.ideas.find((x) => x.id === m.id)!;
              return (
                <li key={m.id} data-mark={m.mark} style={{ "--i": i } as React.CSSProperties}>
                  <strong className="mark">{MARK_LABEL[m.mark]}</strong>
                  <p className="statement">{idea.statement}</p>
                  <p className="quote"><span>&ldquo;{idea.quote}&rdquo;</span></p>
                  {link?.ideaId === m.id && (
                    <div className="link">
                      <p><b>You kept something like this from {link.book}</b></p>
                      <p>{link.statement}</p>
                      <p>What they share: {link.shared}</p>
                    </div>
                  )}
                  {(m.mark === "unsure" || m.mark === "not_mentioned") && (
                    <button className="button small" onClick={() => onCorrect(m.id)}>I did say this</button>
                  )}
                </li>
              );
            })}
          </ul>
          <aside className="next">{children}</aside>
        </>
      ) : (
        <header className="results-head">
          <h1>Not checked yet</h1>
          <p>{page.book}, {page.where}</p>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="results-actions">
            <button className="button primary" onClick={onCheckAgain}>Check again</button>
            <button className="button" onClick={onLeave}>Go back</button>
          </div>
        </header>
      )}
      {lines.length > 0 && (
        <section className="said" aria-labelledby="said-title">
          <h2 id="said-title">What you both said</h2>
          <div className="bubbles"><Bubbles lines={lines} /></div>
        </section>
      )}
    </div>
  );
}
