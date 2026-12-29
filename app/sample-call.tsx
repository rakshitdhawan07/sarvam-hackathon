import { demo } from "@/lib/demo";
import { MARK_LABEL } from "@/lib/marks";
import { sample } from "@/lib/sample";
import Bubbles from "./bubbles";

/** A whole first call without a microphone: hear it, read it, then see how it was marked. */
export default function SampleCall({ marked = true }: { marked?: boolean }) {
  return (
    <>
      <section className="sample" id="sample" aria-labelledby="sample-title">
        <div className="sample-intro">
          <h2 id="sample-title">Hear how a call goes</h2>
          <p>A real call about Franklin&apos;s page, with a computer voice playing the reader. Long pauses are shortened.</p>
          <audio controls preload="none" src="/sample-call.mp3" aria-label="Recording of the sample call" />
        </div>
        <div className="bubbles"><Bubbles lines={sample.lines} /></div>
      </section>
      {marked && (
        <section className="sample" aria-labelledby="sample-marks-title">
          <div className="sample-intro">
            <h2 id="sample-marks-title">What stayed, after that call</h2>
            <p>Only what came back before the book helped counts as remembered.</p>
          </div>
          <ul className="ideas">
            {sample.marks.map(({ id, mark }, i) => {
              const idea = demo.ideas.find((x) => x.id === id)!;
              return (
                <li key={id} data-mark={mark} style={{ "--i": i } as React.CSSProperties}>
                  <strong className="mark">{MARK_LABEL[mark]}</strong>
                  <p className="statement">{idea.statement}</p>
                  <p className="quote"><span>&ldquo;{idea.quote}&rdquo;</span></p>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
