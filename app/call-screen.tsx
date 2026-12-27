"use client";

import { useRef, useState, type ReactNode } from "react";
import { demo } from "@/lib/demo";
import { shrinkForUpload } from "@/lib/shrink";
import type { JudgedIdea, Page } from "@/lib/types";
import CallSession from "./call-session";
import CallbackOffer from "./callback-offer";
import { CameraIcon, Logo, PhoneIcon } from "./icons";
import SampleCall from "./sample-call";
import Scene from "./scene";

type ReadPage = Page & { text: string };

/** `waiting` lists the books that already have a call booked. */
export default function CallScreen({ waiting }: { waiting: ReactNode }) {
  const [page, setPage] = useState<ReadPage>(demo);
  const [own, setOwn] = useState(false);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  const sheet = useRef<HTMLDivElement>(null);

  const current: Page = { ...page, book: own ? title.trim() || "Your book" : page.book };
  const named = !own || title.trim();
  const greeting = `Hi! It's your book${named ? `, ${current.book}` : ""}. I'm an AI voice. Tell me what you remember from ${page.where}. Hindi, English or a mix, whatever is easy.`;

  async function snap(file: File) {
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.set("page", await shrinkForUpload(file));
      const response = await fetch("/api/pages", { method: "POST", body: form });
      // The host's own errors, such as a timeout, are not JSON.
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) throw new Error(data?.error ?? "That page didn't work. Please try again.");
      if (!data.ideas.length) throw new Error("I couldn't find clear ideas on this page. Try another one.");
      setPage({
        book: "",
        where: data.pageNumber ? `page ${data.pageNumber}` : "the page you just read",
        text: data.text,
        ideas: data.ideas,
      });
      setOwn(true);
      sheet.current?.scrollIntoView({ block: "nearest" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "That page didn't work.");
    } finally {
      setBusy(false);
    }
  }

  /** Once saved, a corrected mark must reach the saved copy too. */
  function keep(marks: JudgedIdea[]) {
    if (!saved) return;
    void fetch("/api/attempts", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pageId: saved, kind: "first", marks }),
    }).catch(console.error);
  }

  return (
    <CallSession
      page={current}
      greeting={greeting}
      onMarks={keep}
      before={({ start, error: callError, full }) => (
        <>
          <Scene className="hero">
            <header className="brand"><Logo />Kitaab Calling</header>
            {waiting}
            <div className="hero-grid">
              <div className="pitch">
                <h1><span>Books that</span> <span>call you</span> <span>back</span></h1>
                <p className="lead">Read the page. Put it away. Then tell the book what you remember. In two days, it calls to hear what stayed.</p>
                <label className="button light snap" data-busy={busy}>
                  <CameraIcon />
                  {busy ? "Reading your page..." : own ? "Snap another page" : "Snap a page of your book"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,application/pdf"
                    disabled={busy}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) void snap(file);
                    }}
                  />
                </label>
                {error ? <p className="error" role="alert">{error}</p> : !own && <p className="hint">No book nearby? Try this page.</p>}
              </div>
              <div className="open-book" ref={sheet} data-busy={busy}>
                {/* A new key plays the cover opening again for a new page. */}
                <div className="open-cover" key={page.text} aria-hidden="true"><Logo /></div>
                <section className="sheet" aria-label="The page to read">
                  {own ? (
                    <label className="field">
                      Which book is this?
                      <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Title" />
                    </label>
                  ) : (
                    <h2>{page.book}</h2>
                  )}
                  <blockquote>{page.text}</blockquote>
                  <div className="sheet-foot">
                    {callError && (
                      <p className="error" role="alert">
                        {callError} {full && <a href="#sample">See how a call goes</a>}
                      </p>
                    )}
                    <button className="button primary" onClick={start} disabled={busy}><PhoneIcon />I&apos;ve read it. Call me</button>
                  </div>
                </section>
              </div>
            </div>
          </Scene>
          <section className="steps" aria-label="How it works">
            <div><h2>Now</h2><p>Read one page of a paper book, then close it.</p></div>
            <div><h2>Right after</h2><p>Talk to the book for up to three minutes, in Hindi, English or a mix. It asks about what you missed.</p></div>
            <div className="steps-last"><h2>In two days</h2><p>Your book rings. Tell it again without looking, and see which ideas stayed with you. Can&apos;t wait? After your call, preview this in a minute.</p></div>
          </section>
          <SampleCall />
          <footer className="foot">
            <p>Your book speaks with an AI voice. We don&apos;t keep page photos, your voice or what you said. Sarvam processes the audio and page images.</p>
          </footer>
        </>
      )}
      after={(marks, restart) => (
        <>
          <CallbackOffer
            page={current}
            sample={!own}
            marks={marks}
            saved={saved}
            onSaved={setSaved}
            onDone={() => { setSaved(null); restart(); }}
          />
        </>
      )}
    />
  );
}
