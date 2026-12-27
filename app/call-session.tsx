"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ConversationAgent } from "@sarvam/voice-agents-sdk/browser";
import type { CallAudio } from "@/lib/call-audio";
import { bookNotes } from "@/lib/notes";
import type { JudgedIdea, Line, Link, Page } from "@/lib/types";
import LiveCall from "./live-call";
import Results from "./results";

type Stage = "ready" | "connecting" | "talking" | "judging" | "result";

const MAX_CALL_MS = 3 * 60 * 1000;
const CONNECT_MS = 20_000;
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
  /** The call in progress. Anything that ends the call clears it first, so a late event can't end the next one. */
  const agent = useRef<ConversationAgent | null>(null);
  const sound = useRef<CallAudio | null>(null);
  /** Goes up when a call starts or is given up, so a slow start can tell it is no longer wanted. */
  const attempt = useRef(0);
  const booked = useRef(false);
  const heard = useRef<Line[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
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

  useEffect(() => abandon, []);

  async function start() {
    const mine = ++attempt.current;
    const unwanted = () => attempt.current !== mine;
    let session: ConversationAgent | undefined;
    setError("");
    setLines([]);
    setMarks([]);
    heard.current = [];
    setFull(false);
    setLink(null);
    setStage("connecting");
    try {
      // Ask for the microphone first, so a refusal doesn't use up a turn.
      const microphone = await navigator.mediaDevices.getUserMedia({ audio: true });
      microphone.getTracks().forEach((track) => track.stop());
      if (unwanted()) return;

      const booking = await fetch("/api/calls", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(callbackFor ? { pageId: callbackFor } : { page: { book: page.book, where: page.where, ideas: page.ideas } }),
      });
      if (!booking.ok) {
        const { error, reason } = await booking.json();
        if (unwanted()) return;
        setStage("ready");
        setError(error);
        setFull(Boolean(reason));
        return;
      }
      booked.current = true;
      if (unwanted()) return release();
      const { link: found } = (await booking.json()) as { link: Link | null };
      setLink(found);

      const [{ AgentState, ConversationAgent, InteractionType }, { CallAudio }] = await Promise.all([
        import("@sarvam/voice-agents-sdk/browser"),
        import("@/lib/call-audio"),
      ]);
      if (unwanted()) return release();
      const audio = new CallAudio();
      let connected = (_: boolean) => {};
      // The SDK's own waitForConnect says yes while the line is still opening.
      const connecting = new Promise<boolean>((resolve) => (connected = resolve));
      const call = new ConversationAgent({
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
        audioInterface: audio,
        transcriptCallback: async (message) => {
          if (agent.current !== call) return;
          heard.current = [
            ...heard.current,
            // The SDK's browser build does not export Role, though its types say it does.
            { who: (message.role as string) === "user" ? "reader" : "book", text: message.content },
          ];
          setLines(heard.current);
        },
        stateCallback: (state) => {
          if (state === AgentState.CONNECTED || state === AgentState.SPEAKING) connected(true);
        },
        endCallback: async () => void finish(call),
      });
      session = call;
      agent.current = call;
      sound.current = audio;
      await call.start();
      void call.waitForDisconnect().then(() => connected(false));
      const patience = setTimeout(() => connected(false), CONNECT_MS);
      const open = agent.current === call && (await connecting);
      clearTimeout(patience);
      // Given up or ended meanwhile. Stop again, because the first stop may have come before the line opened.
      if (agent.current !== call) return void (await call.stop().catch(() => {}));
      if (!open) throw new Error("The call didn't connect in time.");
      setStage("talking");
      timer.current = setTimeout(hangUp, MAX_CALL_MS);
      // A lost connection only closes the line. It never says the call ended.
      void call.waitForDisconnect().then(() => finish(call, true));
    } catch (e) {
      const over = unwanted() || (session && agent.current !== session);
      if (!over) agent.current = null;
      await session?.stop().catch(() => {});
      if (over) return;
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
    if (!booked.current) return;
    booked.current = false;
    void fetch("/api/calls", { method: "DELETE", keepalive: true }).catch(console.error);
  }

  /** Drops the call without a result, at any point. */
  function abandon() {
    attempt.current++;
    clearTimeout(timer.current);
    const call = agent.current;
    agent.current = null;
    call?.stop().catch(() => {});
    release();
  }

  function cancel() {
    abandon();
    setStage("ready");
  }

  async function hangUp() {
    const call = agent.current;
    if (!call) return;
    await call.stop().catch(() => {});
    await finish(call);
  }

  async function finish(call: ConversationAgent, dropped = false) {
    if (agent.current !== call) return;
    agent.current = null;
    clearTimeout(timer.current);
    // When the book ends the call, the microphone stays on until we stop it. Let its goodbye play out first.
    call.mute();
    void sound.current?.played().then(() => call.stop()).catch(console.error);
    release();
    if (!heard.current.some((l) => l.who === "reader" && l.text.trim())) {
      setError(
        dropped
          ? "The call dropped before I heard you. Check your connection, then try again."
          : "I couldn't hear you on that call. Check your microphone, then try again.",
      );
      setStage("ready");
      return;
    }
    await judge();
  }

  async function judge() {
    let problem = "I heard you, but couldn't check what you said.";
    setError("");
    setStage("judging");
    try {
      const response = await fetch("/api/judge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lines: heard.current, ideas: page.ideas }),
      });
      const data = await response.json().catch(() => null);
      if (data?.reason) problem = data.error; // a limit, already in plain words
      if (!response.ok || !data) throw new Error(data?.error ?? `The check failed: ${response.status}`);
      const { marks } = data as { marks: JudgedIdea[] };
      setMarks(marks);
      onMarks?.(marks);
    } catch (e) {
      console.error(e);
      setError(problem);
    }
    setStage("result");
  }

  function correct(id: string) {
    const corrected = marks.map((m) => (m.id === id ? { ...m, mark: "remembered" as const } : m));
    setMarks(corrected);
    onMarks?.(corrected);
  }

  function restart() {
    setError("");
    setLines([]);
    setStage("ready");
  }

  return (
    <div ref={view} tabIndex={-1} className="view">
      {stage === "ready" && before({ start, error, full })}
      {(stage === "connecting" || stage === "talking" || stage === "judging") && (
        <LiveCall stage={stage} book={page.book} lines={lines} seconds={MAX_CALL_MS / 1000} onHangUp={hangUp} onCancel={cancel} />
      )}
      {stage === "result" && (
        <Results page={page} marks={marks} lines={lines} link={link} error={error} onCorrect={correct} onCheckAgain={judge} onLeave={restart}>
          {after(marks, restart)}
        </Results>
      )}
    </div>
  );
}
