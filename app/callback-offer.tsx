"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { callTime } from "@/lib/format";
import { allowRinging } from "@/lib/subscribe";
import type { JudgedIdea, Page } from "@/lib/types";
import { PhoneIcon } from "./icons";

const CANT_RING = {
  "install-first": "On iPhone, books can only ring from the Home Screen: tap Share, then Add to Home Screen, and open Kitaab Calling from there next time.",
  unsupported: "This browser can't ring.",
  denied: "Notifications are blocked, so your book can't ring.",
  failed: "I couldn't set up ringing in this browser.",
};

const PREVIEW_SECONDS = 60;

/** Counts down on this page, then opens the ringing screen. */
function PreviewCountdown({ id }: { id: string }) {
  const router = useRouter();
  const [left, setLeft] = useState(PREVIEW_SECONDS);

  useEffect(() => {
    // Compare with the clock, because browsers slow timers down in a hidden tab.
    const at = Date.now() + PREVIEW_SECONDS * 1000;
    const tick = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((at - Date.now()) / 1000));
      setLeft(seconds);
      if (seconds) return;
      clearInterval(tick);
      router.push(`/call/${id}`);
    }, 250);
    return () => clearInterval(tick);
  }, [id, router]);

  return (
    <div className="offer">
      <p className="offer-message" role="status">Your book will ring in a minute. Keep this page open and your sound on.</p>
      <p className="countdown" role="timer">{left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "Ringing..."}</p>
    </div>
  );
}

type Props = {
  page: Page;
  /** The built-in page: whoever is trying it wants to see the callback now, not in two days. */
  sample: boolean;
  marks: JudgedIdea[];
  saved: string | null;
  onSaved: (id: string) => void;
  onDone: () => void;
};

export default function CallbackOffer({ page, sample, marks, saved, onSaved, onDone }: Props) {
  const [busy, setBusy] = useState<"later" | "preview" | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  async function accept(kind: "later" | "preview") {
    setBusy(kind);
    setMessage("");
    try {
      // A preview rings on this page, so it needs no permission.
      const ringing = kind === "later" ? await allowRinging() : null;
      const response = await fetch("/api/callbacks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          page: { book: page.book, where: page.where, ideas: page.ideas },
          marks,
          preview: kind === "preview",
          subscription: typeof ringing === "string" ? null : ringing,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) {
        setMessage(response.status === 429 && data?.error ? data.error : "I couldn't save that. Please try again.");
        return;
      }
      if (kind === "preview") {
        setPreview(data.id);
      } else {
        const when = callTime(data.dueAt);
        setMessage(
          typeof ringing === "string"
            ? `${CANT_RING[ringing]} Come back here on ${when} and your book will be waiting.`
            : `Your book will call you on ${when}. Until then, don't look back at the page.`,
        );
      }
      onSaved(data.id);
    } catch (e) {
      console.error(e);
      setMessage("I couldn't save that. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  if (preview) return <PreviewCountdown id={preview} />;

  const later = (
    <button key="later" className={`button ${sample ? "light" : "primary"}`} onClick={() => accept("later")} disabled={!!busy}>
      {!sample && <PhoneIcon />}{busy === "later" ? "Saving..." : "Call me in two days"}
    </button>
  );
  const soon = (
    <button key="soon" className={`button ${sample ? "primary" : "light"}`} onClick={() => accept("preview")} disabled={!!busy}>
      {sample && <PhoneIcon />}{busy === "preview" ? "Saving..." : sample ? "Call me back in a minute" : "Preview it in a minute"}
    </button>
  );

  return (
    <>
      <div className="offer">
        {!saved && (
          <>
            <h2>Will it still be there in two days?</h2>
            <p>{sample ? "Your book can call back in a minute to show you how it works." : "Let your book call you back and find out."} It keeps these ideas and your result, not your voice or what you said.</p>
            {sample ? [soon, later] : [later, soon]}
          </>
        )}
        {message && <p className="offer-message" role="status">{message}</p>}
      </div>
      <button className="button light" onClick={onDone}>Done</button>
    </>
  );
}
