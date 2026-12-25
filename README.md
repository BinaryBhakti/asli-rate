# Asli Rate

**The agent said 12%. The real rate is 24.2%.**

Loan agents and phone shops in India often quote a "flat" rate or a "no cost" EMI. Both hide what the loan really costs. With Asli Rate you describe the offer in your own words, in Hindi, Hinglish or English. The app asks for anything you left out, then shows the real yearly rate and the extra rupees you will pay.

Built for the Sarvam Year-End Hackathon 2026, track **Save More Money**.

> Status: Day 1 (25 Dec 2026). Runs locally. No live link yet.

**[Watch the 34-second demo](docs/demo.mp4)** (sample offer in a computer voice; the app and its answers are real).

## What works today

- Speak an offer in any order (up to 28 seconds), or type it. No format to learn.
- Missing details are asked one at a time. Each answer can be spoken, tapped or typed, and "don't know" is always an option.
- A summary to confirm or change before any result.
- Real yearly rate, monthly instalment and extra cost, including the fees you enter.
- Asks which one you meant when it hears two values ("EMI 1800... 5800").
- Refuses numbers that cannot be right, such as instalments that never repay the loan, or an EMI too small for the quoted rate.
- Shows when a loan with a higher quoted rate would cost less, worked out on your own numbers (for example 16% reducing against 12% flat).
- Switch the screen between Hindi, Hinglish and English at any point. You can speak in any of them, whatever the screen shows.
- Three questions to ask the agent before signing.
- Speaks the answer aloud, in Hindi or English. If you spoke the offer, the answer starts by itself.

## Sarvam products used

| Product | Where | What it does |
|---|---|---|
| Saaras v4 (speech to text) | `listen()` in `api/check.js` | Turns the spoken offer into text |
| Sarvam 105B | `extract()` in `api/check.js` | Decides which spoken number is the price, rate, months, fee or EMI |
| Bulbul v4 (text to speech) | `api/speak.js` | Speaks the result: the quoted rate, the real rate, the extra rupees and what to ask for |

Reading a paper offer with Document AI is planned, not built.

## How it works

```
phone mic -> POST /api/check -> Saaras v4 -> Sarvam 105B -> interpret() -> you confirm -> calculate() in the browser
result    -> POST /api/speak -> calculate() again on the server -> Bulbul v4 -> phone speaker
```

**The AI never does the maths.** `interpret()` reads the numbers out of the transcript itself and drops any AI answer that was not actually spoken. `calculate()` then works out the monthly rate at which your instalments equal the money you really received, times 12. This is the method behind the APR in RBI's Key Facts Statement, and a test checks it against RBI's published example (₹20,000 loan, 17.07%).

More detail: open [`docs/architecture.html`](docs/architecture.html) in a browser.

## Run it

Needs Node 22 or newer. There are no packages to install.

```bash
cp .env.example .env.local   # then add your Sarvam API key
npm test
npm run dev                  # http://localhost:3000
```

To deploy, run `vercel deploy --prod` and set `SARVAM_API_KEY` in the Vercel project. Usage limits are in `lib/limit.js`.

## Privacy

No login, no database, no analytics. To limit usage, the server keeps a count per network address in memory for up to a day. A recording goes to our server and on to Sarvam's API. The app does not save or log it. To speak the answer, the page sends the loan's numbers to our server, and the finished sentence goes to Sarvam. The API key stays on the server. The page loads its font (Anek Devanagari) from Google Fonts, so Google sees that request.

## Limitations

- Tested with one person's voice and with computer-generated voices. Other people, accents and noisy rooms are not tested yet.
- Speech to text can join two numbers said close together ("4,200, 24 months" became "4,224"), so check the numbers before you trust the result.
- Assumes equal monthly instalments, the first one a month after you get the money, with all fees paid upfront.
- Insurance and other charges are only counted if you add them to the fees box.
- It shows what a loan costs. It does not tell you whether to take it.
