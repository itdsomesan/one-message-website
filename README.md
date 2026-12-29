# One message website: how my website factory is built

A small business needs a decent web page, and most owners don't have the time or the money to sort one out. I type one short request with the name, the town and what they do. About nine minutes later there's a new website online.

> **There are two versions.** The video shows the full one on my own server. The one in these files is a small clean version you can run yourself. [See the difference](#the-full-version-i-built) or [build your own](#build-your-own).

### [▶ Watch it and see how it's built](https://itdsomesan.github.io/one-message-website/)

Nothing to install. It works on a phone too.

[![One message on the left, the finished garage website on the right. Click to watch the video](screenshots/video.png)](https://itdsomesan.github.io/one-message-website/)

> **Real or made up?** The run in the video is real: one message, a real build, a real web address. The garage is made up, and so are its prices and reviews.

> **Where it stands:** It works, and I use it for test websites. A person has to read every page before a customer uses it, because the AI can make things up.
>
> The small version is new. I ran it from start to finish with a real AI (Claude) and a pretend table, and it made a complete page in 6 minutes. I haven't run it yet with Kimi K3, a baserow.io account or a real Cloudflare upload. The assistant's instructions were tried in a chat, not on Telegram.

## What it's for, and what it's not

- **Good for:** a first version of a one-page website for a small business, ready to look at in minutes.
- **Not for:** online shops, bookings or sites with many pages. The contact form isn't connected, and the AI can make things up, so read every word before it goes online.

## The problem

A one-page website for a garage or a florist isn't hard, but somebody has to write it, design it, make it work on a phone and put it online. For the owner that's a job for "one day". So people look them up and find nothing.

## How it works

```mermaid
flowchart TD
  T[A row I type in the table] --> A[Request waiting in the table]
  M[Or a message to my assistant on Telegram] -.-> A
  A --> B[My server picks it up]
  B --> C[It chooses a style]
  C --> D[The AI plans the page]
  D --> E[The AI writes the page]
  E --> F{Checks}
  F -- fails once --> E
  F -- fails twice --> X[Nothing goes online, the row says why]
  F -- good --> S[Saved as one HTML file, your draft]
  S --> G[Online at a test address]
  G --> H[I read it before a customer sees it]
```

1. **A request goes in a table.** Every website starts as one row. I can type it myself, or my assistant on Telegram adds it. The factory works the same without the assistant.
2. **My server picks it up.** A small program looks at the table every 5 seconds and builds one website at a time.
3. **It chooses a style.** One of 11 that I wrote, skipping the last four it used.
4. **The AI plans the page.** Colours, letters, and every section with its heading and words.
5. **The AI writes the page.** The whole website in one file. Another tool makes the background picture.
6. **The program checks it.** Is the page complete, does it have a form, does it follow 14 rules. If something important is wrong, it goes back to the AI once. Still broken? Nothing goes online.
7. **It's saved as one simple HTML file.** Double-click it and it opens in your browser. That's your working draft: change it in any text editor before anybody else sees it.
8. **It goes online** at a test address, hidden from search engines, and the link goes in the table. In the small version this part is off until you turn it on.

[The web page](https://itdsomesan.github.io/one-message-website/) shows what came out of each step for the garage.

## How I built it

| When | What changed | Why |
|---|---|---|
| July 2026 | A few single test pages | To learn how to put a website on Cloudflare |
| 1 August | The first factory, with one fixed template | It worked, but every site had the same shape |
| 2 August | The AI writes the whole page. Checks, a second try, its own sections and pictures | Pages were cut off halfway, and stock photos didn't fit |
| 29 November | 11 styles and 14 rules | The pages still leaned towards the same look |
| 16 December | The run in the video | |
| 22 December | Test addresses hidden from search engines | So nobody finds a made-up business by accident |
| 29 December | A separate test copy at home. There the AI looks at pictures of its own page and improves it, and it's told to use only facts from the request | So I can try ideas without touching the one I use |
| Next | Move what works from the test copy into the real one | The AI still makes things up, so this matters most |

## Build your own

Two ways. Do the simple one first. The second only adds to it.

**Before you start:** it works on Windows, Mac and Linux, and you'll type a few commands. Kimi K3 costs $3 per million tokens in and $15 out from its maker (checked 29 December 2026; a token is a bit less than a word). At that price one website can't cost more than about $4. I haven't measured the usual cost.

### The simple way: a table and a script

**1. Make the table.** Open a free account on [baserow.io](https://baserow.io). Click **New table**, then **Paste table data**, and paste this in:

```text
Name	Request	Status	Link	Notes
Example	Too short	Pending		
Example	Too short	Processing		
Example	Too short	Done		
Example	Too short	Failed		
```

Leave "First row is header" ticked and press **Add table**. Now click the small arrow on the **Status** column, choose **Edit field**, change its type to **Single select** and save. Baserow fills in the four choices by itself. You can delete the example rows after that.

**2. Get the table's key.** Click your workspace name at the top left, then **My settings**, **Database tokens**, **Create token**. **A new key can open everything you have, so narrow it down:** switch off all four permissions, click **show databases**, and tick only create, read and update for this one table. The table's number is next to its name there, for example "id: 1071". The three dots next to the key's name let you copy it.

**3. Get a key for the AI.** On [OpenRouter](https://openrouter.ai/settings/keys), add a little credit and create a key. **Set a credit limit on it**, such as $5, so a mistake can't cost more.

**4. Get the files.** Install [Node.js](https://nodejs.org) 22 or newer. On this page press **Code**, then **Download ZIP**, and unpack it.

**5. Fill in the settings.** Copy `settings.example.txt`, name the copy `settings.txt`, and put in the two keys and the table number. That file stays on your computer.

**6. Check it.** Open a terminal in the folder and type:

```bash
node factory.js check
```

It says "Ready", or tells you what to fix. This builds nothing and costs nothing.

**7. Build a website.** Add a row in Baserow with a name, a request and the status Pending. Then:

```bash
node factory.js
```

It looks for new rows every 5 seconds and builds one website at a time. Stop it with Ctrl+C.

**8. Open your draft.** The Notes column says where it is, for example `sites/1/public/index.html`. Double-click it. The notes also list any detail that wasn't in your request. Read every word, and change what's wrong in a text editor.

**9. Put it online, if you want to.** Make a Cloudflare API token from the "Edit Cloudflare Workers" template and put it in `settings.txt` as `CLOUDFLARE_TOKEN`. If you have more than one Cloudflare account, fill in `CLOUDFLARE_ACCOUNT` too. Then, with your row number:

```bash
node factory.js publish 1
```

You get a test address, hidden from search engines.

### Add an assistant on Telegram

Now you can send a request from your phone. The assistant also makes it better: you write "website for my mate's garage", it asks for the town and the services, writes a clear request and shows it to you first.

I use [Hermes](https://github.com/NousResearch/hermes-agent), which is open source. Another assistant works too, if it can run a command on the same computer and follow a written instruction.

1. Install Hermes on the computer that runs the factory.
2. In Telegram, message `@BotFather`, send `/newbot` and copy the bot's token.
3. Run `hermes gateway setup`, choose Telegram, and give it the token and **your own Telegram number**. Then only you can use it. `@userinfobot` tells you the number.
4. Copy [agent/SKILL.md](agent/SKILL.md) to `~/.hermes/skills/productivity/website-request/SKILL.md`. Inside it, change FACTORY to the folder with `factory.js`.
5. Run `hermes gateway`, leave `node factory.js` running too, and send: "Make a website for a garage".

An assistant that can run commands is powerful. Keep it to your own number, and never turn on the setting that lets everybody in.

## The full version I built

| Part | What it does | Small version | Full version |
|---|---|---|---|
| Table | Holds the requests | baserow.io or your own | On my own server |
| Styles, plan, writing, checks, second try | Make the page | Yes | Yes |
| Draft file | One HTML file you can open and change | Yes | Yes, plus a zip copy |
| Made-up facts | Warns about details that weren't in the request | Yes | Not yet, I'm testing it |
| Daily limit | Stops after a number of websites | Yes, 5 a day | No |
| Online | A Cloudflare test address | When you ask | By itself |
| Picture at the top | Made by Pollinations | No, colour and shapes | Yes |
| Old website | Reads it first if there's a link | No | Yes |
| Assistant | Sends requests from Telegram | You add it | Hermes |

## What it's built with

The full version:

| Part | What I use |
|---|---|
| The table of requests | Baserow |
| The program that runs it all | Node.js, about 700 lines, on my Unraid server at home |
| The AI that plans and writes | Kimi K3, through OpenRouter |
| The picture at the top | Pollinations |
| Putting it online | Cloudflare Workers |
| Sending a request from my phone (optional) | Hermes, an open-source assistant, on Telegram |

## More from the same factory

Six more test websites it made, each with its own look. The businesses are made up, and so are their ratings, years and badges.

![Six websites: a travel guide, a roofer, a day spa, a second garage, a web studio and a spa retreat](screenshots/gallery.jpg)

## Is it safe?

- **Who can use it:** anybody who can add a row to your table can start a build, so don't share the table. Set a credit limit on the AI key too.
- **Where the keys are:** mine are on my own server. Yours stay in `settings.txt` on your computer, which Git ignores.
- **What leaves your computer:** the request goes to Baserow. The request and the page go to the AI company, so nothing private goes in a request.
- **Going online:** the small version waits for you. Mine does it by itself, but only at a test address hidden from search engines. A page goes on a customer's own address after I've read it and said yes.
- **The contact form isn't connected** on a test page. Some test pages still show a thank-you message, and nothing is sent.
- **Fake reviews are against the law in the UK.** If the AI wrote one, it has to come out.

## Check it yourself

1. **[Open the garage website](https://itdsomesan.github.io/one-message-website/example/).** It's the page from the video. The phone number is changed to one that can't belong to anybody
2. **Compare it with the request** on [the web page](https://itdsomesan.github.io/one-message-website/). The request has no prices, no reviews and no phone number. The garage page has all three

## Thank you

The idea came from **Nick Saraev**. In [his video](https://www.youtube.com/watch?v=h6G9R4UxR6g) he gives Claude one prompt and it designs 25 websites on its own. He reads out the exact prompt and explains how it ran and which tools he gave it. I went a different way, with Baserow, my own server and Kimi K3, because that's what I already use. If you use Claude, his way might be easier for you.

## What I learned

- **A page can pass every check and still lie.** The garage passed, with three happy customers who don't exist. My instructions said not to invent a street address, and said nothing about reviews.
- **Without a list of styles, every page looks the same.** Asking for "a nice design" gives you the same page each time.
- **Check first, then publish.** An AI can stop in the middle of a page. The factory looks for the end of the file before anything goes online.

## Words used here

| Word | Meaning |
|---|---|
| Table | An online list of requests, a bit like a spreadsheet |
| Style | A short description of a look, so the AI doesn't pick the same one each time |
| Test address | A web address for looking at a page before it goes on the real one |

<details>
<summary><b>For developers</b></summary>

### What's in the files

- `docs/` the web page, the video and the garage website
- `factory.js` the small version, one file, nothing to install
- `rules.js` the 11 styles, the rules, the 18 page checks and a finder for facts the request didn't give
- `settings.example.txt` copy it to `settings.txt`
- `agent/SKILL.md` the instructions for the assistant
- `tests/` run on Windows, Linux and Mac

### Run the tests

```bash
node --test tests/factory.test.js tests/run.test.js
```

### Known limits

- One page, in British English
- The checks read the file as text. They don't open it on a phone
- The finder for made-up facts misses some. In the test run it said nothing stood out, and the page still claimed "Class 4, 5 & 7" MOTs, which nobody asked for
- A few failed rules don't stop a page. The row in the table lists them
- The garage page loads Tailwind, Font Awesome and fonts from other servers

</details>
