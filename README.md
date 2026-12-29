# Kitaab Calling

**Read a page. Tell the book what you remember. Two days later, it calls you back.**

Built for the Sarvam Year-End Hackathon 2026, Read More Books track.

**[Try it live](https://sarvam-hackathon-six.vercel.app)**. No sign-up needed. Allow the microphone when asked, or [hear a sample call](https://sarvam-hackathon-six.vercel.app/#sample) without one.
<!-- TODO demo video: **[Watch the demo](https://YOUR-VIDEO)** -->

## Why

Finishing a book is one thing. Still having its ideas a week later is another. Highlights and summaries show you the answer again, so they can't tell you what you really kept.

Kitaab Calling asks you to say it from memory, out loud, in the language you think in. It is for people who read in English but explain more easily in Hindi or Hinglish.

## How it works

1. **Read.** Snap a page of a paper book, or pick a page from a PDF. No book nearby? A page from Benjamin Franklin's autobiography is ready.
2. **Talk.** The page is hidden and you talk to the book for up to three minutes. It listens first, asks about one idea you missed, explains it if it's gone, and asks where you could use it in your own life.
3. **See what stayed.** Each idea is shown with the book's own words, marked by how you recalled it. If you said something it missed, correct it with a tap.
4. **Get called back.** About two days later your book rings through a browser notification, between 9 AM and 9 PM India time. You tell it again without looking, and see both results side by side.

Can't wait two days? Ask for a **one-minute preview** of the callback. It is stored separately from real two-day results.

<!-- TODO reader results, only once real two-day callbacks are in. State how many people:
## What readers kept
N readers, one page each: X of Y ideas recalled right after reading, and Z of Y about two days later.
-->

## More than a quiz

- **Honest marks.** "Remembered on your own" only counts what you said before the book pointed at anything. An idea that came back after a nudge is marked as that, and repeating what the book just explained doesn't count. There are no scores out of 10, and the book never says "wrong".
- **Backed by the page.** Every idea needs an exact quote from the page. If the quote isn't there, the idea is dropped.
- **Hear what slipped away.** After a call, the missed ideas can be spoken back in under a minute, in Hindi or English. Hindi lines are checked against the original idea, and one that fails twice is spoken in English instead.
- **Books that point to each other.** If a new page teaches the same lesson as an idea you kept from another book, the book tells you just before goodbye. Books still waiting to call are never mentioned, because that would refresh the memory they're about to test.
- **Your shelf.** Every page you've saved for a callback, what you recalled each time, and a button for the next page. Ideas stay hidden until the book has called.

## Does it judge fairly?

Being told you forgot something you just said is the fastest way to lose trust, so this was tested with labelled answers in Hindi, Hinglish and English. Run on 29 Dec 2026:

| Test | Result |
|---|---|
| 32 short retellings, 128 marks | 119 right, 9 "not sure", **0 wrong** |
| 12 of those that were never used for tuning, 48 marks | 47 right, 1 "not sure", **0 wrong** |
| 15 whole calls, with hints, pauses and giveaways | **14 of 15** marked exactly as labelled. The other gave credit for an idea we had labelled "not sure" |

When it isn't sure, it asks you instead of guessing. These are small sets we labelled ourselves. They are in [samples](samples), and [Check the parts](#check-the-parts) shows how to repeat them.

## Built with Sarvam

| Product | What it does here | Code |
|---|---|---|
| **Voice Agents** | Holds the live call in the browser | [call-session.tsx](app/call-session.tsx), [agent-setup.md](docs/agent-setup.md) |
| **Document AI** | Reads the text from a page photo | [pages/route.ts](app/api/pages/route.ts) |
| **Sarvam 105B** | Finds the ideas worth remembering, writes the Hindi recap, and describes what two books share | [ideas.ts](lib/ideas.ts), [recap.ts](lib/recap.ts), [links.ts](lib/links.ts) |
| **Prism** | Judges what you recalled, spots when the book gave something away, and checks recaps and links between books | [judge.ts](lib/judge.ts) |
| **Bulbul v4 Flash** | Speaks the recap | [recap.ts](lib/recap.ts) |

The app is Next.js and TypeScript, with Postgres for storage and Web Push for ringing.

## Run it

You need Node.js 20.9 or later and a [Sarvam](https://www.sarvam.ai) account with API keys.

1. Get the code and install it:

   ```sh
   git clone https://github.com/rakshitdhawan07/sarvam-hackathon.git
   cd sarvam-hackathon
   npm install
   ```

2. Copy `.env.example` to `.env.local` and set `SARVAM_API_KEY`.
3. Create the voice agent by following [docs/agent-setup.md](docs/agent-setup.md). Add its three IDs, and the separate `SARVAM_VOICE_API_KEY`, to `.env.local`.
4. Set `CRON_SECRET` to any long random text. Calls won't start without it.
5. Run `npm run dev` and open http://localhost:3000

Without a `DATABASE_URL`, everything is kept in a local `.data` folder, so you don't need a database to try it.

**To test ringing:** run `npx web-push generate-vapid-keys`, put both keys in `.env.local`, and set `VAPID_SUBJECT` to a `mailto:` or `https://` address. Set `CALLBACK_DELAY_MINUTES=1` to skip the two-day wait, then restart the app. Once a book is due, ring it with `node --env-file=.env.local scripts/ring-due.mjs`.

**To deploy:** set the same variables plus `DATABASE_URL`, and have a scheduler call `/api/cron/due` every few minutes with the header `Authorization: Bearer <CRON_SECRET>`.

## Check the parts

Run these with the app running and `LIMITS_OFF=1` in `.env.local`, which only works in development. They use Sarvam credits.

- `node scripts/test-prism.mjs`: compares Prism's marks with labelled Hindi, Hinglish and English retellings. Add `--calls` for just the 15 whole-call samples.
- `node scripts/test-page.mjs photo.jpg`: reads a page photo and prints the ideas found.

## Limits

Calls cost credits, so every paid route checks limits first and refuses if it can't.

| Limit | Default |
|---|---|
| New calls per visitor | 4 in 24 hours. Calls that end within 20 seconds don't count |
| Pages read per visitor | 6 in 24 hours |
| Callbacks | 2 tries per saved page in 24 hours, never blocked by the daily credit limit |
| Previews | 2 in 24 hours |
| Spoken recaps | 4 in 24 hours, only within an hour of a call |
| New calls per network | 40 in 24 hours |
| Calls at once | 4 |
| Credits | 200 a day and 700 in total (`DAILY_SPEND_LIMIT`, `SPEND_LIMIT`) |

`node --env-file=.env.local scripts/spend.mjs` shows estimated use. `PAUSED=1` stops all calls.

## Good to know

- Calls are designed for English, Hindi and Hinglish.
- On iPhone and iPad, books can only ring if the app is added to the Home Screen.
- There are no accounts. Your shelf belongs to the browser you used.
- Scanned PDFs work. Password-locked ones don't.

## Privacy

**Stored:** the book's title, where the page is, the ideas found with their quotes, which ones you recalled, whether the callback was a preview, your browser's notification address, a random ID for your browser, and a record of your usage against a scrambled network address that changes daily.

**Not stored by this app:** page photos, full page text, your voice, transcripts and recaps. A PDF opens on your device, and only a picture of the page you pick is sent. Sarvam processes the audio, page images and text.
