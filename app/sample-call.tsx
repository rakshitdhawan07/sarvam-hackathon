import type { Line } from "@/lib/types";
import Bubbles from "./bubbles";

/** From a real test call on 26 Dec 2026, in which a generated voice played the reader. */
const LINES: Line[] = [
  { who: "reader", text: "Franklin को Spectator की writing बहुत पसंद आई। उसने हर sentence के छोटे notes बनाए और कुछ दिन के लिए side में रख दिए।" },
  { who: "book", text: "अच्छा, और कुछ याद है आपको?" },
  { who: "reader", text: "नहीं, बस इतना ही याद है।" },
  { who: "book", text: "वैसे, notes बनाने के बाद उन्होंने उन essays को फिर से लिखने के लिए क्या किया था?" },
  { who: "reader", text: "शायद उसने बिना किताब देखे अपने शब्दों में दोबारा लिखा।" },
  { who: "book", text: "हाँ, बिल्कुल सही। उन्होंने बिना किताब देखे essays को अपने शब्दों में दोबारा लिखा और फिर अपनी गलतियाँ सुधारने के लिए उन्हें original के साथ compare किया।" },
];

export default function SampleCall() {
  return (
    <section className="sample" id="sample" aria-labelledby="sample-title">
      <div className="sample-intro">
        <h2 id="sample-title">Here&apos;s how a call goes</h2>
        <p>From a real test call, with a computer voice playing the reader.</p>
      </div>
      <div className="bubbles"><Bubbles lines={LINES} /></div>
    </section>
  );
}
