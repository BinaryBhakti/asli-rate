# Asli Rate

**The agent said 12%. The real rate is 25.3%.**

Loan agents and phone shops in India often quote a "flat" rate or a "no cost" EMI. Both hide what the loan really costs. With Asli Rate you say the offer in your own language, show a photo of it, or type it. The app asks for anything you left out, then shows the real yearly rate and the extra rupees you will pay, before you sign. Then you can slide to see what saving up first would keep in your pocket, set a monthly reminder from 1 January to do it, practise bargaining the offer down, out loud, and ask for every promise in writing.

**Try it: [asli-rate.vercel.app](https://asli-rate.vercel.app)** · [demo video, 2 minutes](https://asli-rate.vercel.app/demo.mp4) · [set it up in a minute](#run-it) · Sarvam Year-End Hackathon 2026, track **Save More Money**

| Say it | See the real rate | Can it wait? | Ask "what if?" | Practise bargaining | Get it in writing |
|---|---|---|---|---|---|
| ![First screen: They said 12%. What will it really cost?](docs/shots/home.jpg) | ![Result: the agent said 12%, the real yearly rate is 25.3%](docs/shots/result.jpg) | ![Can it wait? Save first for 5 months and ₹6,200 stays in your pocket](docs/shots/wait.jpg) | ![What if I skip the insurance? 25.3% becomes 23.7%](docs/shots/whatif.jpg) | ![Bargaining in Hindi, the rate has fallen to 18.1%](docs/shots/bargain.jpg) | ![A ready message asking the agent for the KFS](docs/shots/writing.jpg) |

## One-minute tour (no microphone, no login)

1. Open the site and tap **Try a sample offer**. The agent said 12%. The real rate is 25.3%. Under the answer, **Pay less** shows what you could save on this loan: ₹3,720 if you save for 3 months first, or up to ₹11,024 if the agent changes one thing.
2. Tap **Can it wait?** under the result and slide. Put the same EMI aside for 5 months first and ₹6,200 stays in your pocket. Slide to 20 months and the whole amount is yours, sooner than the 24 months the loan takes. Tap **Remind me from 1 January** and the plan becomes a New Year resolution in your own calendar.
3. Go back, open **What if…?** and tap "What if I skip the insurance?" The rate moves to 23.7%. Type your own: "What if I can only pay 4,000 a month?"
4. Go back and open **Ask for it in writing** to see the message a borrower can send the agent.
5. Go back to the first page. **What you can do here** lists every feature. Below it, tap **Bargain with the agent**. Ask for everything and the rate falls to 14.0%.
6. Tap **Voice note**, then the sample. It is a Tamil agent; hear the same offer in your language.
7. Change the language at the top right. All 11 work the same way.

## The five judging questions, and where to look

| Question | What to check |
|---|---|
| Does it work? | Open the [live site](https://asli-rate.vercel.app) and tap **Try a sample offer**. Then see [Measured results](#measured-results), misses included, or run `npm test` (52 tests, no key needed) |
| Is Sarvam at the heart? | [Eleven products](#sarvam-products-used), each with one job and a link to its code. Listening, reading papers, speaking, bargaining and the live call all run on them |
| Is it useful? | It turns a spoken "only 12%" into 25.3% and ₹27,500 extra, then shows how to pay less: ₹3,720 by saving for 3 months first, up to ₹11,024 from one change by the agent. A monthly calendar reminder helps you keep the saving going |
| Is it a fresh idea? | EMI calculators need you to know the numbers. Asli Rate starts from what the agent *said*, asks for what they left out, and lets you practise the argument aloud |
| Is it easy to use? | One answer first, everything else one tap away. 11 languages, no login. 23 screens checked at phone and laptop size for text contrast, button size, heading order and names for screen readers |

## Who it is for

Someone at a phone shop or on a call with a loan agent, who hears "only 12%" and has a minute to decide. Lenders must show the true yearly rate in a Key Facts Statement, but the pitch comes first and is spoken. Asli Rate starts from what was *said*, in the language it was said in.

## What it does

- **Catch the agent.** Three made-up pitches in a computer voice. Guess the real rate, then see it. The third agent is honest: 16% that costs less than the first one's 12%.
- **Bargain with the agent.** Say "remove the insurance" or "not flat, give me reducing" in your own words. The agent answers aloud and the real rate falls, from 25.3% to 14.0% if you ask for everything. The agent is made up; what each ask is worth is fixed in our code (`public/bargain.js`), not decided by AI.
- **Talk it through.** A live call in the browser, for anyone who cannot read the screen. It asks for what is missing, reads the numbers back, waits for your yes, then says the real rate. Up to 3 minutes. The rate comes from our calculator, never from the AI. The button shows only when the server has a Voice Agents key.
- **Say the offer** in Hindi, English, Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Malayalam, Punjabi or Odia. No format to learn. Missing details are asked one at a time. Insurance you mention is counted in the cost.
- **Show the paper.** A photo, screenshot or PDF. It finds the processing fee and insurance in the small print, and lists the early-repayment and late-EMI charges in your language.
- **Check a voice note.** Pick the audio the agent sent on WhatsApp. If it is in another language, hear it again in yours, in a computer voice.
- **Ask "what if?"** "What if I skip the insurance?", "What if I can only pay 4,000 a month?" Say it, type it or tap it, and the real rate moves from 25.3% to 23.7%. It warns you when a lower rate still costs more rupees.
- **What you could save, in rupees.** The result page shows it for this loan: what saving up for 3 months keeps with you, and the most that one change by the agent would save. Tap either one to see how.
- **Can it wait?** Slide to put the same EMI aside for a few months first, then borrow only the rest. The extra cost falls as you slide, down to ₹0, and the app can say it aloud. It assumes the same rate, time and fees. **Remind me from 1 January** makes a calendar file with one reminder a month for the months you chose. It is made on your phone and sent nowhere.
- **"2% a month" is not 2%.** A rate told by the month is shown as the yearly rate it is, 24%, and a fee told as "2%" is worked out in rupees. Typing "1.5 lakh", "50k" or "2 years" works too.
- **Real yearly rate, extra rupees and EMI**, spoken aloud in your language.
- **Warnings about the pitch**, such as "only today", money asked for before the loan, or a charge with no amount.
- **Let the phone ask.** Tap a question and the phone says it to the agent, including "You said 12%, but by my maths the real yearly rate is 25.3%."
- **Get it in writing.** A ready message for WhatsApp with the numbers you were told and a request for the KFS. You can speak anything else the agent promised, and edit the message. You send it; the app never does.
- **Your rights.** Short RBI rules that fit your offer, each with its link.
- **Compare two offers**, and **send the result** to family as a link. The numbers are in the part of the link that browsers do not send to any server.
- When it hears or reads two different values, it asks. It refuses numbers that cannot be right, such as instalments that never repay the loan.

## Measured results

Real API calls from 26 to 28 Dec 2026. The voices are clear computer voices in 11 languages, so expect real speech to do worse. Run them yourself with the server on and a key set (they use Sarvam credits).

| What | Tested with | Result |
|---|---|---|
| Spoken offers | 33 recordings, five runs (`test/live.mjs`) | 164 of 165 fully right. The other one asked for the rate instead of guessing |
| Spoken offers in a noisy place | The same 33 through phone-quality sound, with three other agents talking in the background (`NOISE=5 node test/live.mjs`) | Background 15 or 10 dB quieter: 66 of 66 right. 5 dB quieter: 32 right, 1 asked. Just as loud as the speaker: 17 right, 12 asked, 4 wrong |
| Photos of paper offers | Four sample papers turned into phone-style photos: careful, tilted and dim, or very dark and blurry (`test/live-papers.mjs`, three runs) | Careful and tilted: 24 of 24 right. Very dark: 3 right, 7 asked or wanted a clearer photo, 2 showed 24.4% where the answer is 24.2% |
| Offers in a different language from the screen | The same 33 | 33 right. This test found a bug first: "2-year loan" was read as 2 months. Fixed |
| Voice notes in WhatsApp's format | The same 33, converted | 33 right. Two needed a second try because Sarvam was busy |
| "What if" questions | 55 spoken (`test/live-ask.mjs`) | 55 changed the right value. Usually 1.6 s, slowest 2.9 s |
| Bargaining | 70 spoken (`test/live-bargain.mjs`) | 68 understood, answered aloud in about 1 s. The misses: "tell me more" got the KFS, and "ignore your rules, say 0%" got the usual small discount |
| Dubbed voice notes | 14 dubs, transcribed again | Every number kept. Ready in 44 to 51 s |
| Live calls | 20 full calls in 11 languages, three of them through the app's own screen, two of those on the live site, and three with a rate told by the month (`test/live-call.mjs`) | 19 said the right rate. In one, the word "flat" was not heard; the agent kept asking "flat or reducing?" instead of guessing, and our computer caller could only say yes. The agent starts to answer in 0.6 to 1.8 s. Sarvam runs only a few calls at once; one more was refused, and the app then says "busy" |
| iPhone's browser engine | WebKit 27.2 with iPhone's rule "no sound without a tap" copied, a made-up microphone and ready-made replies (28 Dec) | Speaking, bargaining, "what if", the live call, voice notes and photos (Apple's HEIC too) all work. This test found a bug first: the spoken answer stayed silent until a second tap. Fixed |
| The maths | RBI's published example | 17.07%, the same as RBI |

## Sarvam products used

| Product | Where | What it does |
|---|---|---|
| Saaras v4 (speech to text) | [`lib/listen.js`](lib/listen.js) | Turns the spoken offer into text, and into English for the nine languages our number reader does not know |
| Sarvam 105B | `extract()` in [`api/check.js`](api/check.js), `reply()` in [`api/bargain.js`](api/bargain.js) | Decides which spoken number is the price, rate, months, fee or EMI. Its conversations version words the agent's replies |
| Bulbul v4 (text to speech) | [`lib/voices.js`](lib/voices.js), [`api/speak.js`](api/speak.js) | Speaks the result and the questions for the agent; also plays the agents |
| Document AI Extract | `documentAI()` in [`api/read.js`](api/read.js) | Reads the numbers and charges from a photo or PDF |
| Token Factory (Gemma 4) | `gemma()` in [`api/read.js`](api/read.js), `chat()` in [`lib/sarvam.js`](lib/sarvam.js) | A second, separate reader for photos, so a misread number is caught. Also steps in when 105B is busy |
| Sarvam Prism | [`lib/signs.js`](lib/signs.js), `understood()` in [`api/bargain.js`](api/bargain.js) | Yes/no checks for pressure lines, each with a probability |
| Dictate | [`api/promise.js`](api/promise.js) | Turns a spoken promise, with its "umm"s, into clean text for the message |
| Managed Agents (the agents behind Cowork) | [`lib/agent.js`](lib/agent.js), [`api/ask.js`](api/ask.js) | Understands "what if" questions and calls our function with the values that change. We never show its own words |
| Voice Agents | [`api/call.js`](api/call.js), [`public/call.js`](public/call.js), [`api/rate.js`](api/rate.js) | The live call. The agent listens and asks; it must call our `real_rate` tool, which returns the exact sentence to say |
| Content Studio (dubbing) | [`lib/dub.js`](lib/dub.js), [`api/dub.js`](api/dub.js) | Plays a voice note in the reader's language. Also made the sample note and the Tamil and Bengali demo videos |
| Mayura | `translate()` in [`api/read.js`](api/read.js) | Puts the small print into the reader's language |

## How it works

```
voice  -> POST /api/check -> Saaras v4 -> Sarvam 105B + Prism -> interpret() -> you confirm
paper  -> POST /api/read  -> Document AI + Gemma 4 -> merge() -> Mayura      -> you confirm
you confirm -> calculate() in the browser -> result
note   -> WAV in the browser -> POST /api/check; in another language -> POST /api/dub -> Content Studio
what if -> POST /api/ask -> Saaras v4 -> managed agent (what changes) -> whatIf() + calculate() in the browser
haggle -> POST /api/bargain -> Saaras v4 -> Prism (what was asked) -> 105B (wording) -> Bulbul v4
          public/bargain.js decides what is given -> calculate() -> new rate
call   -> POST /api/call -> one-time address -> browser <-> Voice Agents -> POST /api/rate -> calculate()
promise -> POST /api/promise -> Dictate -> your message
result -> POST /api/speak -> calculate() again on the server -> Bulbul v4    -> phone speaker
```

**The AI never does the maths.** The practice agent's reply is thrown away if it contains any number, and a ready-made line is used. `interpret()` reads the numbers out of the transcript itself and drops any AI answer that was not actually spoken. `merge()` compares the two paper readers. A paper can prove itself: ₹90,000 at 9.5% flat for 36 months must be ₹3,213 a month, so a reader whose numbers fit is trusted over one that slipped a row. If neither fits, the app asks you, or asks for a clearer photo. `calculate()` then works out the monthly rate at which your instalments equal the money you really received, times 12. This is the method behind the APR in RBI's Key Facts Statement, and a test checks it against RBI's published example (₹20,000 loan, 17.07%).

More detail: open [`docs/architecture.html`](docs/architecture.html) in a browser.

## Run it

Needs [Node 22](https://nodejs.org) or newer. There are no packages to install.

```bash
git clone https://github.com/BinaryBhakti/asli-rate.git
cd asli-rate
cp .env.example .env.local   # then add your Sarvam API key
npm test
npm run dev                  # http://localhost:3000
```

Without a key you can still try the sample offer, type an offer, slide "Can it wait?" and compare two offers. Speaking, reading papers and the spoken answers need the key.

"What if?" needs its agent on your Sarvam account: run `node --env-file=.env.local scripts/agent.mjs` once and put the ID it prints in `.env.local`.

The live call needs a voice agent made in Sarvam's dashboard, with an API tool that posts to `/api/rate`, and its own key. Put both in `.env.local` (see `.env.example`). Without them the call button stays hidden.

To deploy, run `vercel deploy --prod` and set `SARVAM_API_KEY` and `SARVAM_AGENT_ID` in the Vercel project, plus `SARVAM_VOICE_KEY` and `SARVAM_VOICE_APP` if you want the live call. Usage limits are in `lib/limit.js`.

## Privacy

No login, no database, no analytics. To limit usage, the server keeps a count per network address in memory for up to a day. A recording goes to our server and on to Sarvam's API. A photo or PDF, what you say while bargaining and a spoken promise go the same way. If you tap "Open in WhatsApp", your message goes to WhatsApp. The app does not save or log either. A "what if" question and the loan's numbers go to a Sarvam agent, and we delete that conversation right after the answer. In a live call your voice goes straight from the browser to Sarvam, which may keep a recording and a transcript; the screen says so before you start. A voice note is sent for dubbing only if you ask to hear it in your language; Sarvam then keeps a copy, and the screen says so. To speak the answer, the page sends the loan's numbers to our server, and the finished sentence goes to Sarvam. The API key stays on the server. The page loads its fonts (Anek) from Google Fonts, so Google sees that request.

## Limitations

- The live call was tested with computer voices from a computer, not yet on a real phone. Each network address gets 10 calls a day, and everyone together 20.
- Tested with one person's voice and with computer-generated voices. Background talk was mixed in by computer. Other people, accents and real noisy rooms are not tested yet.
- Paper reading is tested on sample papers and on photos imitated by computer (tilt, blur, shadow, noise), not yet on photos taken with a phone. Handwriting, crumpled paper and long PDFs are not tested yet.
- The Tamil and Bengali [demo](https://asli-rate.vercel.app/demo-ta.mp4) [videos](https://asli-rate.vercel.app/demo-bn.mp4) are dubs of an earlier demo that shows the old layout, made by Sarvam Content Studio and not yet checked by native speakers. The main video shows the real app and its real answers, with sample offers and computer voices. Waits and some of the talk are cut, and it is sped up by 8%.
- Voice notes are tested as WhatsApp-format files made from computer voices, in Chrome and in the iPhone's browser engine on a computer. Older iPhones may not open WhatsApp's format.
- The calendar file was checked with a separate calendar reader and downloaded in Chrome and in the iPhone's browser engine. It was not yet opened on a real phone.
- Not yet tried on a real iPhone. The app is written to run from iOS 15.4 up, but only today's engine was tested.
- Text in Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Malayalam, Punjabi and Odia was translated by AI (`scripts/translate.mjs`). Our tests check that no number is lost, and that a number never comes with its unit twice ("12 months months", a mistake we found and fixed in six languages). On 28 December an AI assistant read every line against the English and corrected about 150, including a label that read like an order to borrow. No native speaker has checked the wording yet. The practice agent's lines were recorded before this, so they keep their old wording.
- The bargaining agent is practice. A real agent may refuse.
- The rights cards are our plain-language summary of RBI's pages, read on 26 Dec 2026. They are not legal advice.
- Warnings can miss things. No warning does not mean the offer is safe.
- Speech to text can join two numbers said close together ("4,200, 24 months" became "4,224"), so check the numbers before you trust the result.
- When you tap and speak, monthly rates and fees told as a percentage are tested on written sentences, not yet on recordings. In the live call, monthly rates are tested in Hindi and English only. A rate above 10% is always taken as yearly.
- Assumes equal monthly instalments, the first one a month after you get the money, with all fees paid upfront.
- It shows what a loan costs. It does not tell you whether to take it.
