"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { callbackGreeting } from "@/lib/notes";
import { startRinging } from "@/lib/ringtone";
import type { JudgedIdea, Page } from "@/lib/types";
import Book from "../../book";
import CallSession from "../../call-session";
import { PhoneIcon } from "../../icons";
import SampleCall from "../../sample-call";
import Scene from "../../scene";

const unaided = (marks: JudgedIdea[]) => marks.filter((m) => m.mark === "remembered").length;

/** One bar per idea, filled if it was recalled unaided. The sentence below says the same. */
function Bars({ label, marks }: { label: string; marks: JudgedIdea[] }) {
  return (
    <div className="bars" aria-hidden="true">
      <span>{label}</span>
      <div>{marks.map((m) => <i key={m.id} data-kept={m.mark === "remembered"} />)}</div>
    </div>
  );
}

/** Makes the sound for as long as it is on screen. */
function Ringtone() {
  useEffect(() => startRinging(), []);
  return null;
}

function Compare({ first, now, preview }: { first: JudgedIdea[]; now: JudgedIdea[]; preview: boolean }) {
  const kept = new Set(first.filter((m) => m.mark === "remembered").map((m) => m.id));
  const cameBack = now.filter((m) => m.mark === "remembered" && !kept.has(m.id)).length;
  const later = preview ? "A minute later" : "On the callback";
  return (
    <div className="compare">
      <Bars label="Right after reading" marks={first} />
      <Bars label={later} marks={now} />
      <p>Right after reading, you recalled {unaided(first)} of {first.length} ideas on your own. {later}, {unaided(now)} of {now.length}.</p>
      {cameBack > 0 && (
        <p><b>{cameBack === 1 ? "1 idea" : `${cameBack} ideas`} you couldn&apos;t recall alone the first time came back.</b></p>
      )}
      {preview && <p>This was a preview. The real test comes after two days.</p>}
    </div>
  );
}

type Props = { id: string; page: Page; first: JudgedIdea[]; done: JudgedIdea[] | null; preview: boolean };

export default function AnswerScreen({ id, page, first, done, preview }: Props) {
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
      <Scene className="done">
        <section className="done-card">
          <h1>{page.book}</h1>
          <p>You already took this call.</p>
          <Compare first={first} now={done} preview={preview} />
          <Link className="button primary" href="/">Read another page</Link>
        </section>
      </Scene>
    );
  }

  return (
    <CallSession
      page={page}
      callbackFor={id}
      last={first}
      greeting={callbackGreeting(page.book, page.where, first)}
      onMarks={save}
      before={({ start, error, full }) => (
        <>
          <Scene className="ringing">
            {/* After a failed call, ringing again would talk over the message. */}
            {!error && <Ringtone />}
            <Book title={page.book} mood="ringing" />
            <div className="ringing-text">
              <p className="status" role="status">Your book is calling</p>
              <h1>{page.book}</h1>
            </div>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="ringing-actions">
              <Link className="button light" href="/">Not now</Link>
              <button className="button primary" onClick={start}><PhoneIcon />Answer</button>
            </div>
          </Scene>
          {full && <SampleCall />}
        </>
      )}
      after={(marks) => (
        <>
          <Compare first={first} now={marks} preview={preview} />
          {saveFailed && (
            <p className="error" role="alert">
              This result isn&apos;t saved yet. <button className="button small" onClick={() => save(marks)}>Save again</button>
            </p>
          )}
          <Link className="button primary" href="/">Read another page</Link>
        </>
      )}
    />
  );
}
