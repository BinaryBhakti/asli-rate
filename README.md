# Asli Rate

**The agent said 12%. The real rate is 24.2%.**

Loan agents and phone shops in India often quote a "flat" rate or a "no cost" EMI. Both hide what the loan really costs. With Asli Rate you say the offer in your own language, show a photo of it, or type it. The app asks for anything you left out, then shows the real yearly rate and the extra rupees you will pay, before you sign.

**Try it: [asli-rate.vercel.app](https://asli-rate.vercel.app)**. No offer in hand? Tap **Hear the agent**, listen to a pitch and guess the real rate. It takes a minute and needs no microphone.

Built for the Sarvam Year-End Hackathon 2026, track **Save More Money**.

**[Watch the 34-second demo](docs/demo.mp4)** (made on 25 Dec, before the photo, game and language features; sample offer in a computer voice).

## What it does

- **Catch the agent.** Three made-up pitches in a computer voice. Guess the real rate, then see it. The third agent is honest: 16% that costs less than the first one's 12%.
- **Say the offer** in Hindi, English, Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Malayalam, Punjabi or Odia. No format to learn. Missing details are asked one at a time.
- **Show the paper.** A photo, screenshot or PDF. It finds the processing fee and insurance in the small print, and lists the early-repayment and late-EMI charges in your language.
- **Real yearly rate, extra rupees and EMI**, spoken aloud in your language.
- **Warnings about the pitch**, such as "only today", money asked for before the loan, or a charge with no amount.
- **Let the phone ask.** Tap a question and the phone says it to the agent, including "You said 12%, but by my maths the real yearly rate is 24.2%."
- **Compare two offers**, and **send the result** to family as a link. The numbers are in the part of the link that browsers do not send to any server.
- When it hears or reads two different values, it asks. It refuses numbers that cannot be right, such as instalments that never repay the loan.

## Sarvam products used

| Product | Where | What it does |
|---|---|---|
| Saaras v4 (speech to text) | `listen()` in `api/check.js` | Turns the spoken offer into text, and into English for the nine languages our number reader does not know |
| Sarvam 105B | `extract()` in `api/check.js` | Decides which spoken number is the price, rate, months, fee or EMI |
| Bulbul v4 (text to speech) | `api/speak.js`, `scripts/pitches.mjs` | Speaks the result and the questions for the agent; also plays the agents in the game |
| Document AI Extract | `documentAI()` in `api/read.js` | Reads the numbers and charges from a photo or PDF |
| Token Factory (Gemma 4) | `gemma()` in `api/read.js`, `chat()` in `lib/sarvam.js` | A second, separate reader for photos, so a misread number is caught. Also steps in when 105B is busy |
| Sarvam Prism | `lib/signs.js` | Yes/no checks for pressure lines, each with a probability |
| Mayura | `translate()` in `api/read.js` | Puts the small print into the reader's language |

## How it works

```
voice  -> POST /api/check -> Saaras v4 -> Sarvam 105B + Prism -> interpret() -> you confirm
paper  -> POST /api/read  -> Document AI + Gemma 4 -> merge() -> Mayura      -> you confirm
you confirm -> calculate() in the browser -> result
result -> POST /api/speak -> calculate() again on the server -> Bulbul v4    -> phone speaker
```

**The AI never does the maths.** `interpret()` reads the numbers out of the transcript itself and drops any AI answer that was not actually spoken. `merge()` compares the two paper readers and asks you when they differ. `calculate()` then works out the monthly rate at which your instalments equal the money you really received, times 12. This is the method behind the APR in RBI's Key Facts Statement, and a test checks it against RBI's published example (₹20,000 loan, 17.07%).

More detail: open [`docs/architecture.html`](docs/architecture.html) in a browser.

## Run it

Needs Node 22 or newer. There are no packages to install.

```bash
cp .env.example .env.local   # then add your Sarvam API key
npm test
npm run dev                  # http://localhost:3000
```

With the server running, `node test/live.mjs` plays the game's 33 recordings (3 offers in 11 languages) into the real API and checks every number. On 26 Dec 2026 all 33 were right. These are clear computer voices, so expect real speech to do worse. It uses Sarvam credits.

To deploy, run `vercel deploy --prod` and set `SARVAM_API_KEY` in the Vercel project. Usage limits are in `lib/limit.js`.

## Privacy

No login, no database, no analytics. To limit usage, the server keeps a count per network address in memory for up to a day. A recording goes to our server and on to Sarvam's API. A photo or PDF goes the same way. The app does not save or log either. To speak the answer, the page sends the loan's numbers to our server, and the finished sentence goes to Sarvam. The API key stays on the server. The page loads its fonts (Anek) from Google Fonts, so Google sees that request.

## Limitations

- Tested with one person's voice and with computer-generated voices. Other people, accents and noisy rooms are not tested yet.
- Paper reading is tested on one printed sample sheet. Handwriting, crumpled paper and long PDFs are not tested yet.
- Text in Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Malayalam, Punjabi and Odia was translated by AI (`scripts/translate.mjs`). Our tests check that no number is lost, but no native speaker has checked the wording yet.
- Warnings can miss things. No warning does not mean the offer is safe.
- Speech to text can join two numbers said close together ("4,200, 24 months" became "4,224"), so check the numbers before you trust the result.
- Assumes equal monthly instalments, the first one a month after you get the money, with all fees paid upfront.
- It shows what a loan costs. It does not tell you whether to take it.
