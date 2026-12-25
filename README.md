# Kitaab Calling

Tell your book what you remember. Two days later, it calls you back.

Built for the Sarvam Year-End Hackathon 2026, Read More Books track. **In development.**

## Run it

You need Node.js 20.9 or later and a [Sarvam](https://www.sarvam.ai) API key.

1. `npm install`
2. Copy `.env.example` to `.env.local` and add your key.
3. Create the voice agent with [docs/agent-setup.md](docs/agent-setup.md) and add its IDs.
4. `npm run dev`, then open http://localhost:3000

## Check the parts

With the app running:

- `node scripts/test-prism.mjs`: does Prism judge Hinglish retellings well?
- `node scripts/test-page.mjs photo.jpg`: can it read a phone photo of a page?
