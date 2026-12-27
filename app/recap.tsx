"use client";

import { useEffect, useState } from "react";
import type { Idea, JudgedIdea, Line } from "@/lib/types";
import { SpeakerIcon } from "./icons";

type Made = { text: string; language: string; url: string };
type Props = { ideas: Idea[]; marks: JudgedIdea[]; lines: Line[] };

/** Offers to say the missed ideas aloud. An unsure mark isn't a miss, so it stays out. */
export default function Recap({ ideas, marks, lines }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [made, setMade] = useState<Made | null>(null);

  useEffect(() => () => { if (made) URL.revokeObjectURL(made.url); }, [made]);

  const missed = ideas.filter(({ id }) => marks.some((m) => m.id === id && (m.mark === "not_mentioned" || m.mark === "nudged")));

  async function make() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/recap", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ideas: missed, said: lines.filter((l) => l.who === "reader").map((l) => l.text).join("\n").slice(0, 5000) }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) {
        setError(response.status === 429 && data?.error ? data.error : "I couldn't make the recap. Please try again.");
        return;
      }
      const sound = Uint8Array.from(atob(data.audio), (c) => c.charCodeAt(0));
      setMade({ text: data.text, language: data.language, url: URL.createObjectURL(new Blob([sound], { type: "audio/mpeg" })) });
    } catch (e) {
      console.error(e);
      setError("I couldn't make the recap. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (made) {
    return (
      <section className="recap" aria-label="Recap">
        {/* If the browser blocks autoplay, the reader can press play. */}
        <audio controls autoPlay src={made.url} />
        <p lang={made.language}>{made.text}</p>
      </section>
    );
  }
  if (!missed.length) return null;
  return (
    <section className="recap" aria-label="Recap">
      <button className="button" onClick={make} disabled={busy}><SpeakerIcon />{busy ? "Preparing your recap..." : "Hear what slipped away"}</button>
      {error ? <p className="error" role="alert">{error}</p> : <p>{missed.length === 1 ? "One idea" : `${missed.length} ideas`}, explained aloud in under a minute.</p>}
    </section>
  );
}
