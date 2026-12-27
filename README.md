# Kitaab Calling

Tell your book what you remember. Two days later, it calls you back.

Built for the Sarvam Year-End Hackathon 2026, Read More Books track. **In development.**

## Run it

You need Node.js 20.9 or later and a [Sarvam](https://www.sarvam.ai) API key.

1. `npm install`
2. Copy `.env.example` to `.env.local` and add your key.
3. Create the voice agent with [docs/agent-setup.md](docs/agent-setup.md) and add its IDs.
4. For notifications, run `npx web-push generate-vapid-keys` and fill in the rest of `.env.local`. Set `CALLBACK_DELAY_MINUTES=1` to test without waiting two days.
5. `npm run dev`, then open http://localhost:3000

Without a `DATABASE_URL`, callbacks are kept in a local `.data` folder.

## Photos and PDFs

Snap a page, or choose a PDF and flip to the page you read. The PDF opens in your browser, and only a picture of the page you pick is sent. Scanned PDFs work too. Password-locked ones don't.

## The second call

The book gets private notes on which ideas you missed the first time. It listens first, then asks about one of those, explains it if it's gone, and ends by asking where you could use it in your own life. An idea only counts if you say it before the book explains it. A one-minute preview shows the whole loop, and is stored separately from real two-day results.

After any call, the reader can hear the ideas that slipped away in under a minute, in the language they used. Sarvam-105B puts them into everyday Hindi, Prism checks that each line still says the same thing, and Bulbul v4 Flash speaks them. A line that fails the check twice is spoken in English instead. Recaps aren't stored.

Books can also point to each other. If an idea on the new page teaches the same lesson as one you still remembered when another book called back, the book tells you just before it says goodbye. Prism compares the ideas and most pages have no link. A book that hasn't called back yet is never mentioned, because that would refresh the memory its callback is there to test.

**Your shelf** on the home page keeps every book you've talked to: what you recalled right after reading, what you recalled on the callback, and a button to read the next page. A waiting page shows its score but hides its ideas until it has called.

## Check the parts

With the app running:

- `node scripts/test-prism.mjs`: does Prism judge Hinglish retellings well?
- `node scripts/test-page.mjs photo.jpg`: can it read a phone photo of a page?
- `node --env-file=.env.local scripts/ring-due.mjs`: ring every book that is due

## Limits

Calls cost credits, so every paid route checks limits first and refuses if it can't.

| Limit | Default |
|---|---|
| New calls per visitor | 2 in 24 hours. Calls that fail within 20 seconds don't count |
| Callbacks | 2 tries per saved page, never blocked by the daily limit |
| Previews | 2 in 24 hours. The book rings after a minute instead of two days |
| Spoken recaps | 4 in 24 hours, only within an hour of a call |
| Calls per network | 12 in 24 hours |
| Calls at once | 4 |
| Credits | 200 a day and 700 in total (`DAILY_SPEND_LIMIT`, `SPEND_LIMIT`) |

`node --env-file=.env.local scripts/spend.mjs` shows estimated use. `PAUSED=1` stops all calls. For the test scripts, set `LIMITS_OFF=1`, which only works in development.

## What is stored

The book's title, the ideas found on the page with their quotes, which ones you recalled, whether the callback was a one-minute preview, your browser's notification address, and a count of your calls against a scrambled network address that changes daily. This app does not store page photos, full page text, voice or transcripts. Sarvam processes the audio and page images.
