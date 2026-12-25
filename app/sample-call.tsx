/** From a real test call on 26 Dec 2026, in which a generated voice played the reader. */
const LINES = [
  ["You", "Franklin को Spectator की writing बहुत पसंद आई। उसने हर sentence के छोटे notes बनाए और कुछ दिन के लिए side में रख दिए।"],
  ["Book", "अच्छा, और कुछ याद है आपको?"],
  ["You", "नहीं, बस इतना ही याद है।"],
  ["Book", "वैसे, notes बनाने के बाद उन्होंने उन essays को फिर से लिखने के लिए क्या किया था?"],
  ["You", "शायद उसने बिना किताब देखे अपने शब्दों में दोबारा लिखा।"],
  ["Book", "हाँ, बिल्कुल सही। उन्होंने बिना किताब देखे essays को अपने शब्दों में दोबारा लिखा और फिर अपनी गलतियाँ सुधारने के लिए उन्हें original के साथ compare किया।"],
];

export default function SampleCall() {
  return (
    <section className="transcript" aria-label="Sample call">
      <h2>Meanwhile, here&apos;s how a call goes</h2>
      <p>From a real test call, with a computer voice playing the reader.</p>
      {LINES.map(([who, text], i) => (
        <p key={i} lang={/[\u0900-\u097f]/.test(text) ? "hi" : "en"}><b>{who}:</b> {text}</p>
      ))}
    </section>
  );
}
