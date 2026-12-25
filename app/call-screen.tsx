"use client";

import { useEffect, useRef, useState } from "react";
import type { ConversationAgent } from "@sarvam/voice-agents-sdk/browser";
import { demo } from "@/lib/demo";
import type { Idea, JudgedIdea, Mark } from "@/lib/types";

type Page = { book: string; where: string; text: string; ideas: Idea[] };
type Line = { who: "reader" | "book"; text: string };
type Stage = "reading" | "connecting" | "talking" | "judging" | "result";

const MAX_CALL_MS = 3 * 60 * 1000;
const MARK_LABEL: Record<Mark, string> = {
  remembered: "You remembered this",
  unsure: "Not sure I heard this",
  not_mentioned: "Didn't come up",
};

export default function CallScreen() {
  const [page, setPage] = useState<Page>(demo);
  const [stage, setStage] = useState<Stage>("reading");
  const [lines, setLines] = useState<Line[]>([]);
  const [marks, setMarks] = useState<JudgedIdea[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const agent = useRef<ConversationAgent | null>(null);
  const heard = useRef<Line[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const finished = useRef(false);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      agent.current?.stop().catch(() => {});
    },
    [],
  );

  async function snap(file: File) {
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.set("page", file);
      const response = await fetch("/api/pages", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (!data.ideas.length) throw new Error("I couldn't find clear ideas on this page. Try another one.");
      setPage({ book: "your book", where: data.pageNumber ? `page ${data.pageNumber}` : "the page you just read", text: data.text, ideas: data.ideas });
    } catch (e) {
      setError(e instanceof Error ? e.message : "That page didn't work.");
    } finally {
      setBusy(false);
    }
  }

  async function call() {
    setError("");
    setLines([]);
    setMarks([]);
    heard.current = [];
    finished.current = false;
    setStage("connecting");
    try {
      const { ConversationAgent, BrowserAudioInterface, InteractionType } = await import(
        "@sarvam/voice-agents-sdk/browser"
      );
      const session = new ConversationAgent({
        apiKey: "kept-on-server",
        baseUrl: `${location.origin}/api/voice/`,
        config: {
          org_id: "server",
          workspace_id: "server",
          app_id: "server",
          user_identifier: crypto.randomUUID(),
          user_identifier_type: "custom",
          interaction_type: InteractionType.CALL,
          input_sample_rate: 16000,
          output_sample_rate: 16000,
          initial_bot_message: `Hi! It's your book, ${page.book}. I'm an AI voice. Tell me what you remember from ${page.where}. Hindi, English or a mix, whatever is easy.`,
          agent_variables: {
            book_title: page.book,
            page_label: page.where,
            ideas: page.ideas.map((idea, i) => `${i + 1}. ${idea.statement}`).join("\n"),
          },
        },
        audioInterface: new BrowserAudioInterface(),
        transcriptCallback: async (message) => {
          heard.current = [
            ...heard.current,
            // The SDK's browser build does not export Role, though its types say it does.
            { who: (message.role as string) === "user" ? "reader" : "book", text: message.content },
          ];
          setLines(heard.current);
        },
        endCallback: async () => void finish(),
      });
      agent.current = session;
      await session.start();
      if (!(await session.waitForConnect(10))) throw new Error("The call didn't connect. Please try again.");
      setStage("talking");
      timer.current = setTimeout(hangUp, MAX_CALL_MS);
    } catch (e) {
      finished.current = true;
      await agent.current?.stop().catch(() => {});
      agent.current = null;
      setStage("reading");
      console.error(e);
      setError(
        e instanceof DOMException && e.name === "NotAllowedError"
          ? "Your book needs the microphone to hear you. Allow it, then try again."
          : "The call didn't connect. Please try again in a minute.",
      );
    }
  }

  async function hangUp() {
    await agent.current?.stop().catch(() => {});
    await finish();
  }

  async function finish() {
    if (finished.current) return;
    finished.current = true;
    clearTimeout(timer.current);
    agent.current = null;
    const retelling = heard.current.filter((l) => l.who === "reader").map((l) => l.text).join("\n").trim();
    if (!retelling) {
      setError("I couldn't hear you on that call. Check your microphone, then try again.");
      setStage("reading");
      return;
    }
    setStage("judging");
    try {
      const response = await fetch("/api/judge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ retelling, ideas: page.ideas }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setMarks(data.marks);
    } catch (e) {
      setError(e instanceof Error ? e.message : "I couldn't check your retelling.");
    }
    setStage("result");
  }

  function correct(id: string, mark: Mark) {
    setMarks((all) => all.map((m) => (m.id === id ? { ...m, mark } : m)));
  }

  return (
    <>
      {error && <p className="error" role="alert">{error}</p>}

      {stage === "reading" && (
        <section>
          <h2>{page.book}</h2>
          <blockquote>{page.text}</blockquote>
          <button className="primary" onClick={call} disabled={busy}>I&apos;ve read it. Call me</button>
          <label className="snap">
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

      {stage === "connecting" && <p className="status" role="status">Your book is calling...</p>}

      {stage === "talking" && (
        <section>
          <p className="status" role="status">You&apos;re on the call.</p>
          <p>The page is hidden, so just say what you remember.</p>
          <button onClick={hangUp}>Hang up</button>
        </section>
      )}

      {stage === "judging" && <p className="status" role="status">Thinking about what you said...</p>}

      {stage === "result" && (
        <section>
          <h2>What stayed with you</h2>
          <ul className="ideas">
            {marks.map((m) => {
              const idea = page.ideas.find((i) => i.id === m.id)!;
              return (
                <li key={m.id} data-mark={m.mark}>
                  <strong>{MARK_LABEL[m.mark]}</strong>
                  <p>{idea.statement}</p>
                  <p className="quote">&ldquo;{idea.quote}&rdquo;</p>
                  {m.mark !== "remembered" && (
                    <button onClick={() => correct(m.id, "remembered")}>I did say this</button>
                  )}
                </li>
              );
            })}
          </ul>
          <button className="primary" onClick={() => setStage("reading")}>Done</button>
        </section>
      )}

      {lines.length > 0 && stage !== "reading" && (
        <section className="transcript" aria-label="Transcript">
          {lines.map((l, i) => (
            <p key={i}><b>{l.who === "reader" ? "You" : "Book"}:</b> {l.text}</p>
          ))}
        </section>
      )}
    </>
  );
}
