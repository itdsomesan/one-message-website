# One message website: how my website factory is built

A small business needs a decent web page, and most owners don't have the time or the money to sort one out. I type one short request with the name, the town and what they do. An AI designs the page, looks at pictures of its own work and improves it. About 20 minutes later there's a new website at a test address.

[![The florist website: a big heading, and under it a drawn meadow you can pick flowers from](screenshots/florist.jpg)](https://itdsomesan.github.io/one-message-website/florist/)

### [▶ Open this florist website](https://itdsomesan.github.io/one-message-website/florist/) or [watch one being made](https://itdsomesan.github.io/one-message-website/)

Nothing to install. It works on a phone too.

> **There are two versions.** The full one runs on my own server. The one in these files is a small clean version you can run yourself. [See the difference](#the-full-version-i-built) or [build your own](#build-your-own).

> **Real or made up?** The builds are real: one request, a real AI, a real page. The businesses are made up. On the florist page I corrected one font link the AI had mistyped.

> **Where it stands:** It works, and I use it for test websites. A person has to read every page before a customer uses it, because the AI can make things up.
>
> The video shows the version from 16 December. The newest way, where the AI sees its own page, runs in my test copy, and the florist came from there. I rewrote the small version on 29 December to work the same way, and ran it for real once, on my server: a real Baserow table, Kimi K3 and a real Cloudflare upload. It took 10 minutes and made [this dog groomer's page](https://itdsomesan.github.io/one-message-website/groomer/). I haven't run a real build on Windows, or with a table on baserow.io. The assistant's instructions were tried in a chat, not on Telegram.

## What it's for, and what it's not

- **Good for:** a first version of a one-page website for a small business, ready to look at the same day.
- **Not for:** online shops, bookings or sites with many pages. The contact form isn't connected, and the AI can make things up, so read every word before it goes online.

## The problem

A one-page website for a garage or a florist isn't hard, but somebody has to write it, design it, make it work on a phone and put it online. For the owner that's a job for "one day". So people look them up and find nothing.

## How it works

```mermaid
flowchart TD
  T[A row I type in the table] --> A[Request waiting in the table]
  M[Or a message to my assistant on Telegram] -.-> A
  A --> B[The program picks it up]
  B --> C[The AI designs and writes the page]
  C --> D{Checks}
  D -- complete --> E[Pictures in a real browser]
  E --> F[The AI looks at them and improves the page]
  F -- each round --> D
  D -- never complete --> X[Nothing goes online, the row says why]
  E -- after the last round --> S[Saved as one HTML file, your draft]
  S --> G[Online at a test address]
  G --> H[I read it before a customer sees it]
```

1. **A request goes in a table.** Every website starts as one row. I can type it myself, or my assistant on Telegram adds it. The factory works the same without the assistant.
2. **The program picks it up.** It looks at the table every 5 seconds and builds one website at a time.
3. **The AI designs and writes the page.** It's free to choose the whole look. It isn't free with the facts: only what the request says.
4. **The program checks it.** Is the page complete, does it have a form, does it follow 14 rules, and are there prices, reviews or other details nobody gave?
5. **It takes pictures.** A real browser opens the page at computer and phone size. It also looks for text on top of text, sideways sliding and broken fonts.
6. **The AI looks at them and improves the page.** It gets the pictures and the list of faults. My test copy does three rounds, the small version does two unless you change it.
7. **It's saved as one simple HTML file.** Double-click it and it opens in your browser. That's your working draft: change it in any text editor before anybody else sees it.
8. **It goes online** at a test address, hidden from search engines, and the link goes in the table. In the small version this part is off until you turn it on.

[The web page](https://itdsomesan.github.io/one-message-website/) shows what came out of each step for the florist, with the first and the last version side by side.

## How I built it

| When | What changed | Why |
|---|---|---|
| July 2026 | A few single test pages | To learn how to put a website on Cloudflare |
| 1 August | The first factory, with one fixed template | It worked, but every site had the same shape |
| 2 August | The AI writes the whole page. Checks, a second try, its own sections and pictures | Pages were cut off halfway, and stock photos didn't fit |
| 29 November | 11 styles and 14 rules | The pages still leaned towards the same look |
| 16 December | The run in the video | |
| 22 December | Test addresses hidden from search engines | So nobody finds a made-up business by accident |
| 29 December | A separate test copy at home. There the AI chooses the whole look, sees pictures of its own page and improves it. It's told to use only facts from the request | The pages looked alike, and the AI had never seen one of them |
| Next | Websites with separate pages, and real photos. The first one with six real pages worked in my test copy. After more tests, the new way moves into the factory I use | A friend pointed out that most AI websites are one long page with a menu that only scrolls |

## Build your own

Two ways. Do the simple one first. The second only adds to it.

**Before you start:** it works on Windows, Mac and Linux, and you'll type a few commands. Kimi K3 costs $3 per million tokens in and $15 out from its maker (checked 29 December 2026; a token is a bit less than a word). With the settings as they come, one website can't cost more than about $4. In my test copy, five websites cost about $1.20 each, with one more round than you get here. The one real run of the small version and a six-page test website, built at the same time, cost $3.52 together.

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

**4. Get the files.** Install [Node.js](https://nodejs.org) 22 or newer. You also need Chrome, Edge or Chromium, so the AI can see its page. Windows already has Edge. On this page press **Code**, then **Download ZIP**, and unpack it.

**5. Fill in the settings.** Copy `settings.example.txt`, name the copy `settings.txt`, and put in the two keys and the table number. That file stays on your computer.

**6. Check it.** Open a terminal in the folder and type:

```bash
node factory.js check
```

It says "Ready" and which browser it found, or tells you what to fix. This builds nothing and costs nothing.

**7. Build a website.** Add a row in Baserow with a name, a request and the status Pending. Then:

```bash
node factory.js
```

It looks for new rows every 5 seconds and builds one website at a time. Stop it with Ctrl+C.

**8. Open your draft.** The Notes column says where it is, for example `sites/1/public/index.html`. Double-click it. The pictures of each version are in `sites/1/pictures`. The notes also say if something looks wrong, and list any detail that wasn't in your request. Read every word, and change what's wrong in a text editor.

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
| Free design, checks, pictures, improvement rounds | Make the page | Yes, 2 rounds | In my test copy, 3 rounds |
| 11 styles, a plan, one second try | How the video version makes the page | No | Yes, until the new way moves in |
| Draft file | One HTML file you can open and change | Yes | Yes, plus a zip copy |
| Made-up facts | Warns about details that weren't in the request | Yes | In my test copy |
| Daily limit | Stops after a number of websites | Yes, 5 websites a day | In my test copy |
| Online | A Cloudflare test address | When you ask | By itself |
| Picture at the top | Made by Pollinations | No, the AI draws its own | Yes, in the video version |
| Old website | Reads it first if there's a link | No | Yes |
| Assistant | Sends requests from Telegram | You add it | Hermes |

## What it's built with

The full version:

| Part | What I use |
|---|---|
| The table of requests | Baserow |
| The program that runs it all | Node.js, on my Unraid server at home |
| The AI that designs, writes and looks | Kimi K3, through OpenRouter |
| The browser that takes the pictures | Headless Chrome |
| Movement on the pages | [GSAP](https://gsap.com), and [three.js](https://threejs.org) for 3D |
| The picture at the top, in the video version | Pollinations |
| Putting it online | Cloudflare Workers |
| Sending a request from my phone (optional) | Hermes, an open-source assistant, on Telegram |

## More from the same factory

Six test websites from the version in the video, each with its own look. The businesses are made up, and so are their ratings, years and badges.

![Six websites: a travel guide, a roofer, a day spa, a second garage, a web studio and a spa retreat](screenshots/gallery.jpg)

## Is it safe?

- **Who can use it:** anybody who can add a row to your table can start a build, so don't share the table. Set a credit limit on the AI key too.
- **Where the keys are:** mine are on my own server. Yours stay in `settings.txt` on your computer, which Git ignores.
- **What leaves your computer:** the request goes to Baserow. The request, the page and pictures of the page go to the AI company, so nothing private goes in a request.
- **The browser that takes the pictures** opens the page in an empty profile, so it can't see your own tabs, passwords or history. It can only reach public web addresses.
- **Going online:** the small version waits for you. Mine does it by itself, but only at a test address hidden from search engines. A page goes on a customer's own address after I've read it and said yes.
- **The contact form isn't connected** on a test page. Some test pages still show a thank-you message, and nothing is sent.
- **Fake reviews are against the law in the UK.** If the AI wrote one, it has to come out.

## Check it yourself

1. **[Open the florist website](https://itdsomesan.github.io/one-message-website/florist/)** and compare it with the request on [the web page](https://itdsomesan.github.io/one-message-website/). It has no made-up prices, reviews or phone number. It still says "brown paper", and nobody told it that
2. **[Open the garage website](https://itdsomesan.github.io/one-message-website/example/).** It's the page from the video. The phone number is changed to one that can't belong to anybody
3. **Its request** had no prices, no reviews and no phone number. The garage page has all three

## Thank you

The idea came from **Nick Saraev**. In [his video](https://www.youtube.com/watch?v=h6G9R4UxR6g) he gives Claude one prompt and it designs 25 websites on its own. He gives it full freedom over the design and has it look at pictures of its own pages. I tried that in my factory and the pages got much better, so steps 3, 5 and 6 are his approach, in my own words and with my facts rules added. I use Baserow, my own server and Kimi K3, because that's what I already have. If you use Claude, his way might be easier for you.

## What I learned

- **A page can pass every check and still lie.** The garage passed, with three happy customers who don't exist. My instructions said not to invent a street address, and said nothing about reviews.
- **An AI does better when it can see its work.** With my list of styles, the pages still had the same bones. Freedom, pictures and a demanding review made the biggest difference.
- **Improving can break things too.** In one round the AI mistyped the link to its own font and lost it. Now the program checks for that.
- **Check first, then publish.** An AI can stop in the middle of a page. The factory looks for the end of the file before anything goes online.

## Words used here

| Word | Meaning |
|---|---|
| Table | An online list of requests, a bit like a spreadsheet |
| Round | The AI looks at pictures of its page and sends back a better one |
| Test address | A web address for looking at a page before it goes on the real one |

<details>
<summary><b>For developers</b></summary>

### What's in the files

- `docs/` the web page, the video, and the florist, dog groomer and garage websites
- `factory.js` the small version, nothing to install
- `look.js` opens a page in your browser, takes the pictures and measures what looks wrong. It works alone too: `node look.js page.html`
- `rules.js` the rules, the 18 page checks and a finder for facts the request didn't give
- `settings.example.txt` copy it to `settings.txt`
- `agent/SKILL.md` the instructions for the assistant
- `tests/` run on Windows, Linux and Mac

### Run the tests

```bash
node --test tests/factory.test.js tests/run.test.js
```

### Known limits

- One page, in British English
- The pictures come from a computer pretending to be a phone, not a real phone
- Heavy 3D is slow to photograph on a computer without a graphics card
- The finder for made-up facts misses some. On the florist page it missed "wrapped in brown paper", which nobody asked for
- A few failed rules don't stop a page. The row in the table lists them
- The garage page loads Tailwind, Font Awesome and fonts from other servers

</details>
