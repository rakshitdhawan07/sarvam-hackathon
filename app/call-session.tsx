"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ConversationAgent } from "@sarvam/voice-agents-sdk/browser";
import { bookNotes } from "@/lib/notes";
import type { JudgedIdea, Line, Link, Page } from "@/lib/types";
import LiveCall from "./live-call";
import Results from "./results";

type Stage = "ready" | "connecting" | "talking" | "judging" | "result";

const MAX_CALL_MS = 3 * 60 * 1000;
/** `full` means every line is busy or a limit was reached, so trying again won't help yet. */
export type Ready = { start: () => void; error: string; full: boolean };

type Props = {
  page: Page;
  greeting: string;
  /** Set when the book is calling back about a saved page. */
  callbackFor?: string;
  /** How the first call went, so the book can pick up from there. */
  last?: JudgedIdea[];
  /** What to show before the call. Call `start` from a tap, so the browser allows the microphone. */
  before: (ready: Ready) => ReactNode;
  /** What to show under the result. */
  after: (marks: JudgedIdea[], restart: () => void) => ReactNode;
  /** Runs when marks arrive and whenever the reader corrects one. */
  onMarks?: (marks: JudgedIdea[]) => void;
};

export default function CallSession({ page, greeting, callbackFor, last, before, after, onMarks }: Props) {
  const [stage, setStage] = useState<Stage>("ready");
  const [lines, setLines] = useState<Line[]>([]);
  const [marks, setMarks] = useState<JudgedIdea[]>([]);
  const [error, setError] = useState("");
  const [full, setFull] = useState(false);
  const [link, setLink] = useState<Link | null>(null);
  const agent = useRef<ConversationAgent | null>(null);
  const heard = useRef<Line[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const finished = useRef(false);
  const view = useRef<HTMLDivElement>(null);
  const shown = useRef<Stage>("ready");

  // Each stage replaces the whole screen, so start it from the top, or from what went wrong,
  // and move keyboard focus with it.
  useEffect(() => {
    if (shown.current === stage) return;
    shown.current = stage;
    view.current?.focus({ preventScroll: true });
    scrollTo({ top: 0, behavior: "instant" });
    view.current?.querySelector("[role=alert]")?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [stage]);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (!agent.current) return;
      finished.current = true;
      agent.current.stop().catch(() => {});
      release();
    },
    [],
  );

  async function start() {
    setError("");
    setLines([]);
    setMarks([]);
    heard.current = [];
    finished.current = false;
    setFull(false);
    setLink(null);
    setStage("connecting");
    try {
      // Ask for the microphone first, so a refusal doesn't use up a turn.
      const microphone = await navigator.mediaDevices.getUserMedia({ audio: true });
      microphone.getTracks().forEach((track) => track.stop());

      const booking = await fetch("/api/calls", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(callbackFor ? { pageId: callbackFor } : { page: { book: page.book, where: page.where, ideas: page.ideas } }),
      });
      if (!booking.ok) {
        const { error, reason } = await booking.json();
        finished.current = true;
        setStage("ready");
        setError(error);
        setFull(Boolean(reason));
        return;
      }
      const { link: found } = (await booking.json()) as { link: Link | null };
      setLink(found);

      const [{ ConversationAgent, InteractionType }, { CallAudio }] = await Promise.all([
        import("@sarvam/voice-agents-sdk/browser"),
        import("@/lib/call-audio"),
      ]);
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
          initial_bot_message: greeting,
          agent_variables: {
            book_title: page.book,
            page_label: page.where,
            ideas: bookNotes(page.ideas, last, found),
          },
        },
        audioInterface: new CallAudio(),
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
      if (!(await session.waitForConnect(10))) throw new Error("The call timed out while connecting.");
      setStage("talking");
      timer.current = setTimeout(hangUp, MAX_CALL_MS);
    } catch (e) {
      finished.current = true;
      await agent.current?.stop().catch(() => {});
      agent.current = null;
      release();
      setStage("ready");
      console.error(e);
      setError(
        e instanceof DOMException && e.name === "NotAllowedError"
          ? "Your book needs the microphone to hear you. Allow it, then try again."
          : "The call didn't connect. Please try again in a minute.",
      );
    }
  }

  /** Tells the server the line is free. keepalive lets it finish if the page closes. */
  function release() {
    void fetch("/api/calls", { method: "DELETE", keepalive: true }).catch(console.error);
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
    release();
    if (!heard.current.some((l) => l.who === "reader" && l.text.trim())) {
      setError("I couldn't hear you on that call. Check your microphone, then try again.");
      setStage("ready");
      return;
    }
    await judge();
  }

  async function judge() {
    setError("");
    setStage("judging");
    try {
      const response = await fetch("/api/judge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lines: heard.current, ideas: page.ideas }),
      });
      if (!response.ok) throw new Error(await response.text());
      const { marks } = (await response.json()) as { marks: JudgedIdea[] };
      setMarks(marks);
      onMarks?.(marks);
    } catch (e) {
      console.error(e);
      setError("I heard you, but couldn't check what you said.");
    }
    setStage("result");
  }

  function correct(id: string) {
    const corrected = marks.map((m) => (m.id === id ? { ...m, mark: "remembered" as const } : m));
    setMarks(corrected);
    onMarks?.(corrected);
  }

  return (
    <div ref={view} tabIndex={-1} className="view">
      {stage === "ready" && before({ start, error, full })}
      {(stage === "connecting" || stage === "talking" || stage === "judging") && (
        <LiveCall stage={stage} book={page.book} lines={lines} seconds={MAX_CALL_MS / 1000} onHangUp={hangUp} />
      )}
      {stage === "result" && (
        <Results page={page} marks={marks} lines={lines} link={link} error={error} onCorrect={correct} onCheckAgain={judge}>
          {after(marks, () => { setStage("ready"); setLines([]); })}
        </Results>
      )}
    </div>
  );
}
