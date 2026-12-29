"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { demo } from "@/lib/demo";
import { openPdf, pdfTitle, type Pdf } from "@/lib/pdf";
import type { ShelfBook } from "@/lib/shelf";
import { shrinkForUpload } from "@/lib/shrink";
import { JUST_READ, UNTITLED } from "@/lib/titles";
import type { JudgedIdea, Page } from "@/lib/types";
import CallSession from "./call-session";
import CallbackOffer from "./callback-offer";
import { CameraIcon, Logo, PhoneIcon } from "./icons";
import PagePicker from "./page-picker";
import SampleCall from "./sample-call";
import Scene from "./scene";
import Shelf from "./shelf";

type ReadPage = Page & { text: string };

export default function CallScreen({ shelf }: { shelf: ShelfBook[] }) {
  const router = useRouter();
  const [page, setPage] = useState<ReadPage>(demo);
  const [own, setOwn] = useState(false);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  const [pdf, setPdf] = useState<Pdf | null>(null);
  const [pdfPage, setPdfPage] = useState(1);
  /** The new PDF's title, until one of its pages is read. Before that, the old page still shows. */
  const [pdfName, setPdfName] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);

  const current: Page = { ...page, book: own ? title.trim() || UNTITLED : page.book };
  const ringing = shelf.flatMap(({ title, pages }) => pages.filter((p) => p.ringing).map(({ id }) => ({ id, title })));
  const named = !own || title.trim();
  const greeting = `Hi! It's your book${named ? `, ${current.book}` : ""}. I'm an AI voice. Tell me what you remember from ${page.where}. Hindi, English or a mix, whatever is easy.`;

  function closePdf() {
    void pdf?.destroy();
    setPdf(null);
    setPicking(false);
  }

  /**
   * A photo is read at once. A PDF opens here first, so the reader can choose a page.
   * `book` is the title when the page comes from a book on the shelf.
   */
  async function choose(file: File, book?: string) {
    // Some phones leave the type empty, so look at the name too.
    if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) {
      closePdf();
      return read(file, undefined, book);
    }
    setBusy(true);
    setError("");
    try {
      const opened = await openPdf(file);
      const name = await pdfTitle(opened);
      closePdf();
      setPdf(opened);
      setPdfPage(1);
      setPdfName(book || name);
      setPicking(true);
      sheet.current?.scrollIntoView({ block: "start" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "That PDF couldn't be opened.");
    } finally {
      setBusy(false);
    }
  }

  async function read(file: File, pdfNumber?: number, book?: string) {
    setBusy(true);
    setError("");
    if (pdfNumber) setPdfPage(pdfNumber);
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
        where: data.pageNumber ? `page ${data.pageNumber}` : pdfNumber ? `page ${pdfNumber} of the PDF` : JUST_READ,
        text: data.text,
        ideas: data.ideas,
      });
      if (book !== undefined) setTitle(book);
      if (pdfNumber && pdfName !== null) {
        setTitle(pdfName);
        setPdfName(null);
      }
      setOwn(true);
      setPicking(false);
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
            {shelf.length > 0 && <a className="to-shelf" href="#shelf">Your shelf</a>}
            {ringing.length > 0 && (
              <ul className="waiting" aria-label="Books calling now">
                {ringing.map(({ id, title }) => (
                  <li key={id}><Link className="due" href={`/call/${id}`}><PhoneIcon /><span><b>{title}</b> is calling. Answer</span></Link></li>
                ))}
              </ul>
            )}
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
                      if (file) void choose(file);
                    }}
                  />
                </label>
                {/* While a PDF is open, the message shows beside the page instead. */}
                {error && !picking
                  ? <p className="error" role="alert">{error}</p>
                  : <p className="hint">Reading a PDF? Choose it here too. Only the page you pick leaves your device.{!own && <> No book nearby? Try this page. Can&apos;t talk now? <a href="#sample">Hear a sample call</a>.</>}</p>}
              </div>
              <div className="open-book" ref={sheet} data-busy={busy}>
                {/* A new key plays the cover opening again for a new page. */}
                <div className="open-cover" key={page.text} aria-hidden="true"><Logo /></div>
                <section className="sheet" aria-label="The page to read">
                  {picking && pdf ? (
                    <PagePicker pdf={pdf} from={pdfPage} busy={busy} error={error} onPick={(file, number) => read(file, number)} onCancel={() => { setError(""); setPicking(false); }} />
                  ) : <>
                  {own ? (
                    <label className="field">
                      Which book is this?
                      <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Title" />
                    </label>
                  ) : (
                    <h2>{page.book}</h2>
                  )}
                  {/* Keeps the button that follows the reader below the title. */}
                  <div className="sheet-body">
                  <blockquote>{page.text}</blockquote>
                  <div className="sheet-foot">
                    {callError && (
                      <p className="error" role="alert">
                        {callError} {full && <a href="#sample">See how a call goes</a>}
                      </p>
                    )}
                    <button className="button primary" onClick={start} disabled={busy}><PhoneIcon />I&apos;ve read it. Call me</button>
                    {pdf && <button className="button small" onClick={() => setPicking(true)} disabled={busy}>Choose another page of the PDF</button>}
                  </div>
                  </div>
                  </>}
                </section>
              </div>
            </div>
          </Scene>
          {shelf.length > 0 && (
            <Shelf
              books={shelf}
              busy={busy}
              onNextPage={(file, title) => {
                // Progress and any problem show at the top.
                scrollTo({ top: 0, behavior: "instant" });
                void choose(file, title);
              }}
            />
          )}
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
            onDone={() => {
              if (saved) router.refresh(); // so the shelf shows it
              setSaved(null);
              restart();
            }}
          />
        </>
      )}
    />
  );
}
