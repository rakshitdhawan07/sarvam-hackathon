"use client";

import { useEffect, useRef, useState } from "react";
import type { Line } from "@/lib/types";
import Book from "./book";
import Bubbles from "./bubbles";
import { HangUpIcon } from "./icons";
import Scene from "./scene";

const STATUS = {
  connecting: "Connecting your call...",
  talking: "You're on the call",
  judging: "Thinking about what you said...",
};

function Timer({ limit }: { limit: number }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const from = Date.now();
    const tick = setInterval(() => setSeconds(Math.floor((Date.now() - from) / 1000)), 500);
    return () => clearInterval(tick);
  }, []);
  const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  return <span className="timer" role="timer">{clock(Math.min(seconds, limit))} of {clock(limit)}</span>;
}

type Props = { stage: keyof typeof STATUS; book: string; lines: Line[]; seconds: number; onHangUp: () => void; onCancel: () => void };

export default function LiveCall({ stage, book, lines, seconds, onHangUp, onCancel }: Props) {
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [lines]);

  return (
    <Scene className="live">
      <div className="live-grid" data-talked={lines.length > 0}>
        <div className="live-book">
          <Book title={book} mood={stage === "judging" ? "thinking" : "listening"} />
          <div className="live-status">
            <p className="status" role="status">{STATUS[stage]}</p>
            {stage === "talking" && (
              <>
                <p>The page is hidden, so just say what you remember.</p>
                <Timer limit={seconds} />
              </>
            )}
          </div>
        </div>
        {lines.length > 0 && (
          <div className="bubbles live-log" ref={log} role="log" aria-label="Transcript" tabIndex={0}>
            <Bubbles lines={lines} />
          </div>
        )}
      </div>
      {stage !== "judging" && (
        <div className="live-bar">
          {stage === "talking"
            ? <button className="button hangup" onClick={onHangUp}><HangUpIcon />Hang up</button>
            : <button className="button light" onClick={onCancel}>Cancel</button>}
        </div>
      )}
    </Scene>
  );
}
