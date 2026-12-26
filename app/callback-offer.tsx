"use client";

import { useState } from "react";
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

type Props = { page: Page; marks: JudgedIdea[]; saved: string | null; onSaved: (id: string) => void };

export default function CallbackOffer({ page, marks, saved, onSaved }: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function accept() {
    setBusy(true);
    setMessage("");
    const ringing = await allowRinging();
    try {
      const response = await fetch("/api/callbacks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          page: { book: page.book, where: page.where, ideas: page.ideas },
          marks,
          subscription: typeof ringing === "string" ? null : ringing,
        }),
      });
      if (!response.ok) throw new Error(await response.text());
      const { id, dueAt } = await response.json();
      const when = callTime(dueAt);
      setMessage(
        typeof ringing === "string"
          ? `${CANT_RING[ringing]} Come back here on ${when} and your book will be waiting.`
          : `Your book will call you on ${when}. Until then, don't look back at the page.`,
      );
      onSaved(id);
    } catch (e) {
      console.error(e);
      setMessage("I couldn't save that. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="offer">
      {!saved && (
        <>
          <h2>Will it still be there in two days?</h2>
          <p>Let your book call you back and find out. It keeps these ideas and your result, not your voice or what you said.</p>
          <button className="button primary" onClick={accept} disabled={busy}><PhoneIcon />{busy ? "Saving..." : "Call me in two days"}</button>
        </>
      )}
      {message && <p className="offer-message" role="status">{message}</p>}
    </div>
  );
}
