"use client";

import Link from "next/link";
import { useState } from "react";
import type { JudgedIdea, Page } from "@/lib/types";
import CallSession from "../../call-session";

const unaided = (marks: JudgedIdea[]) => marks.filter((m) => m.mark === "remembered").length;

function Compare({ first, now }: { first: JudgedIdea[]; now: JudgedIdea[] }) {
  return (
    <p className="compare">
      Right after reading, you recalled {unaided(first)} of {first.length} ideas on your own. On the callback, {unaided(now)} of {now.length}.
    </p>
  );
}

type Props = { id: string; page: Page; first: JudgedIdea[]; done: JudgedIdea[] | null };

export default function AnswerScreen({ id, page, first, done }: Props) {
  const [saveFailed, setSaveFailed] = useState(false);

  async function save(marks: JudgedIdea[]) {
    try {
      const response = await fetch("/api/attempts", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pageId: id, kind: "callback", marks }),
      });
      if (!response.ok) throw new Error(await response.text());
      setSaveFailed(false);
    } catch (e) {
      console.error(e);
      setSaveFailed(true);
    }
  }

  if (done) {
    return (
      <section>
        <h1>{page.book}</h1>
        <p>You already took this call.</p>
        <Compare first={first} now={done} />
        <Link href="/">Read another page</Link>
      </section>
    );
  }

  return (
    <CallSession
      page={page}
      callbackFor={id}
      greeting={`Hi, it's your book again, ${page.book}. I'm an AI voice. You told me about ${page.where} a little while ago. What still stays with you? Hindi, English or a mix, whatever is easy.`}
      onMarks={save}
      before={(start) => (
        <section className="ringing">
          <h1>{page.book}</h1>
          <p role="status">Your book is calling</p>
          <button className="primary" onClick={start}>Answer</button>
          <Link href="/">Not now</Link>
        </section>
      )}
      after={(marks) => (
        <>
          <Compare first={first} now={marks} />
          {saveFailed && (
            <p className="error" role="alert">
              This result isn&apos;t saved yet. <button onClick={() => save(marks)}>Save again</button>
            </p>
          )}
          <Link href="/">Read another page</Link>
        </>
      )}
    />
  );
}
