import type { JudgedIdea, Line } from "./types";

/** A real call on 29 Dec 2026, with a generated voice as the reader. The marks are the ones the app gives it. */
export const sample: { lines: Line[]; marks: JudgedIdea[] } = {
  lines: [
    { who: "reader", text: "फ्रैंकलिन को स्पेक्टेटर की राइटिंग बहुत पसंद आई। उसने हर सेंटेंस के छोटे नोट्स बनाए और कुछ दिन के लिए साइड में रख दिए।" },
    { who: "book", text: "अच्छा, और कुछ याद है?" },
    { who: "reader", text: "नहीं, बस इतना ही याद है।" },
    { who: "book", text: "फिर उन notes को कुछ दिनों बाद इस्तेमाल करके उन्होंने क्या किया?" },
    { who: "reader", text: "ये तो याद नहीं आ रहा।" },
    { who: "book", text: "सोचिए, जब उन्होंने वो notes दोबारा उठाए, तो उन्होंने बिना किताब देखे क्या करने की कोशिश की होगी?" },
    { who: "reader", text: "अच्छा, हाँ।" },
    { who: "reader", text: "अच्छा हाँ, उसने बिना किताब देखे अपने शब्दों में सब दोबारा लिखा।" },
    { who: "book", text: "अरे वाह, बिल्कुल सही! अब आप बताइए कि अपनी लाइफ में आप इस तरीके का इस्तेमाल कहाँ कर सकते हैं?" },
    { who: "reader", text: "मैं ऑफिस के ईमेल्स ऐसे ही प्रैक्टिस कर सकता हूँ।" },
    { who: "book", text: "बहुत बढ़िया आइडिया है! आप एक बार फिर से वो हिस्सा पढ़िए जहाँ वो लिखना सीखते हैं। फिर मिलते हैं, बाय!" },
  ],
  marks: [
    { id: "idea_1", mark: "unsure" },
    { id: "idea_2", mark: "remembered" },
    { id: "idea_3", mark: "nudged" },
    { id: "idea_4", mark: "not_mentioned" },
  ],
};
