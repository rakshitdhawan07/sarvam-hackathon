"use client";

import { useState } from "react";
import { demo } from "@/lib/demo";
import { shrinkForUpload } from "@/lib/shrink";
import type { JudgedIdea, Page } from "@/lib/types";
import CallSession from "./call-session";
import CallbackOffer from "./callback-offer";

type ReadPage = Page & { text: string };

export default function CallScreen() {
  const [page, setPage] = useState<ReadPage>(demo);
  const [own, setOwn] = useState(false);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<string | null>(null);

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
    <>
      {error && <p className="error" role="alert">{error}</p>}
      <CallSession
        page={current}
        greeting={greeting}
        onMarks={keep}
        before={(start) => (
          <section>
            {own ? (
              <label className="field">
                Which book is this?
                <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Title" />
              </label>
            ) : (
              <h2>{page.book}</h2>
            )}
            <blockquote>{page.text}</blockquote>
            <button className="primary" onClick={start} disabled={busy}>I&apos;ve read it. Call me</button>
            <label className="field">
              {busy ? "Reading your page..." : "Or snap a page of your own book"}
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
          </section>
        )}
        after={(marks, restart) => (
          <>
            <CallbackOffer page={current} marks={marks} saved={saved} onSaved={setSaved} />
            <button onClick={() => { setSaved(null); restart(); }}>Done</button>
          </>
        )}
      />
    </>
  );
}
