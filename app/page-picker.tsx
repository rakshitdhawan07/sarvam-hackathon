"use client";

import { useEffect, useRef, useState } from "react";
import { drawPage, pageImage, type Pdf } from "@/lib/pdf";

type Props = {
  pdf: Pdf;
  /** Where to open the file: the page chosen last time. */
  from: number;
  busy: boolean;
  error: string;
  onPick: (image: File, number: number) => void;
  onCancel: () => void;
};

/** Flip to a page of the PDF. Only the chosen page is sent. */
export default function PagePicker({ pdf, from, busy, error, onPick, onCancel }: Props) {
  const last = pdf.numPages;
  const [number, setNumber] = useState(from);
  const [typed, setTyped] = useState(String(from));
  const [problem, setProblem] = useState("");
  const [taking, setTaking] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    let stop = () => {};
    setProblem("");
    // Drawn apart and copied when ready, so a quick flip never mixes two pages.
    const next = document.createElement("canvas");
    const width = Math.min(1400, (canvas.current?.parentElement?.clientWidth ?? 600) * Math.min(2, devicePixelRatio));
    void (async () => {
      const drawing = await drawPage(pdf, number, next, { width });
      stop = () => {
        drawing.promise.catch(() => {}); // cancelling always rejects it
        drawing.cancel();
      };
      if (cancelled) return stop();
      await drawing.promise;
      const shown = canvas.current;
      if (cancelled || !shown) return;
      shown.width = next.width;
      shown.height = next.height;
      shown.getContext("2d")?.drawImage(next, 0, 0);
    })().catch((e) => {
      if (cancelled) return;
      console.error(e);
      setProblem("This page couldn't be shown. Try another one.");
    });
    return () => {
      cancelled = true;
      stop();
    };
  }, [pdf, number]);

  function go(to: number) {
    setNumber(to);
    setTyped(String(to));
  }

  function type(text: string) {
    setTyped(text);
    const to = Number(text);
    if (Number.isInteger(to) && to >= 1 && to <= last) setNumber(to);
  }

  async function take() {
    setTaking(true);
    try {
      onPick(await pageImage(pdf, number), number);
    } catch (e) {
      console.error(e);
      setProblem("That page couldn't be read. Try another one.");
    } finally {
      setTaking(false);
    }
  }

  const waiting = busy || taking;
  return (
    <div className="picker">
      <h2>Which page did you read?</h2>
      <div className="picker-page">
        <canvas ref={canvas} role="img" aria-label={`Page ${number} of your PDF`} />
      </div>
      <div className="sheet-foot">
        {(problem || error) && <p className="error" role="alert">{problem || error}</p>}
        <div className="picker-flip">
          <button className="button small" onClick={() => go(number - 1)} disabled={waiting || number <= 1}>Back</button>
          <label>
            Page
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={last}
              value={typed}
              disabled={waiting}
              onChange={(e) => type(e.target.value)}
              onBlur={() => setTyped(String(number))}
            />
            of {last}
          </label>
          <button className="button small" onClick={() => go(number + 1)} disabled={waiting || number >= last}>Next</button>
        </div>
        <button className="button primary" onClick={take} disabled={waiting || !!problem}>{waiting ? "Reading your page..." : "Use this page"}</button>
        <button className="button small" onClick={onCancel} disabled={waiting}>Cancel</button>
      </div>
    </div>
  );
}
