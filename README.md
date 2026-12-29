# One message website: a finished page from a short description

A small business needs a decent web page, and most owners don't have the time or the money to sort one out. I send one message with the business name, the town and what they do. About nine minutes later there's a new website online.

This project shows how it works and lets you make a page for your own business, with any AI chat you already use.

> **This is the small version.** You copy one message into your AI chat and paste the answer back. The page checks it and shows you what the AI may have made up. My own version does it all by itself. [See the full version](#the-full-version-i-built).

### [▶ Watch it and make your own](https://itdsomesan.github.io/one-message-website/)

Nothing to install. It works on a phone too.

[![One message on the left, the finished garage website on the right. Click to watch the video](screenshots/video.png)](https://itdsomesan.github.io/one-message-website/)

> **Real or made up?** The run in the video is real: one message, a real build, a real web address. The garage is made up, and so are its prices and reviews. The flower shop is made up too.

> **Where it stands:** Ready to try. I tested the message with Claude and the page passed every check on the first try. I haven't tested it with ChatGPT or Gemini yet.

## What it's for, and what it's not

- **Good for:** a first version of a one-page website for a small business.
- **Not for:** online shops, bookings or sites with many pages. The contact form isn't connected, and the AI can make things up, so read every word before it goes online.

## The problem

A one-page website for a garage or a florist isn't hard, but somebody has to write it, design it, make it work on a phone and put it online. For the owner that's a job for "one day". So people look them up and find nothing.

## How it works

### 1. Say what the business does

Name, town, services, opening hours, phone or email. Pick one of 11 styles, so two businesses don't end up with the same page.

![The form, filled in for a made-up flower shop](screenshots/form.png)

### 2. Send the message to your AI chat

The page turns your answers into one long, careful message. Copy it, paste it in ChatGPT, Claude or whatever you use, and wait a few minutes.

### 3. Paste the answer back

It makes 18 checks: is the page finished, does it work on a phone, can people tap to call, can search engines read it.

**Then it asks "Is this true?"** and lists the phone numbers, prices, reviews and years that you never gave it. This is the garage from the video:

![The list of things the AI made up for the garage: a phone number, three prices, fifteen years and three reviews](screenshots/claims.png)

### 4. Look at it and download it

You get one file. The flower shop below came from the message in step 2, first try.

![The flower shop page](screenshots/flowers.png)

Open them yourself: [the garage](https://itdsomesan.github.io/one-message-website/example/) and [the flower shop](https://itdsomesan.github.io/one-message-website/example-2/).

## More from the same factory

Six more test websites it made, each with its own look. The businesses are made up, and so are their ratings, years and badges.

![Six websites: a travel guide, a roofer, a day spa, a second garage, a web studio and a spa retreat](screenshots/gallery.jpg)

## The full version I built

It runs on my own server at home. I send a message from my phone and get a link back.

```mermaid
flowchart LR
  A[My message on Telegram] --> B[Hermes, my assistant]
  B --> C[A new row in my list]
  C --> D[The factory picks a style and plans the page]
  D --> E[The AI writes the page]
  E --> F{Checks}
  F -- not good enough --> E
  F -- good --> G[Goes online at a test address]
  G --> H[The link comes back to me]
```

| Part | What it does | Small version | Full version |
|---|---|---|---|
| The request | Says what the business is | A form | A message on Telegram |
| The assistant | Adds the request and tells me how it's going | No | Hermes, an open-source agent |
| The list | Keeps every request, its status and its link | No | Baserow |
| The style | Makes pages look different from each other | You pick from 11 | It picks, and skips the last 4 it used |
| The plan | Decides the sections before writing | Part of the one message | A separate step |
| The writing | Writes the whole page | Your AI chat | Kimi K3, through OpenRouter |
| The main picture | Goes behind the title | No, it uses drawings and colour | Pollinations |
| The checks | Finds what's missing | 18 checks, you fix it | Mostly the same checks. If it fails, it tries once more |
| Made-up facts | Lists what you didn't tell it | Yes | **Not yet** |
| Going online | Gives the page an address | You do it | Cloudflare, by itself, at a test address |
| The server | Runs all of it | Not needed | Unraid, at home |

A test address is hidden from search engines. A page only goes on a customer's own address after I say so.

## Is it safe?

**This page, yes.** There's no sign-in, and it doesn't send or save what you type. The website you paste runs in a closed box on the page.

- **What leaves your computer:** only what you paste in your AI chat. That company gets it, so don't put anything private in it.
- **The contact form isn't connected.** A person who fills it in reaches nobody until someone connects it. The page says so.
- **The checks can miss things.** They look for patterns, like a price or a phone number. They can't know what's true. Read every word before it goes online.
- **Fake reviews are against the law in the UK.** If the AI wrote one, take it out.

**The full version needs more care**, because it puts pages online by itself. I'm the only one who can send it requests, it uses test addresses, and the keys stay on my server. None of them are in these files.

## Check it yourself

Open [the web page](https://itdsomesan.github.io/one-message-website/) and try these:

1. **Click "Try it with the garage website".** 18 of 18 checks passed, and 8 things to question, with three reviews in them
2. **Click "Fill in an example", then "Write my message".** The message says the proof is NOT GIVEN and tells the AI to leave it out
3. **Paste "hello" and click "Check it".** It says it can't find a website in that

## What I learned

- **A page can pass every check and still lie.** The garage passed all of them, with three happy customers who don't exist. My instructions said not to invent a street address, and said nothing about reviews. The small version now says it, and checks it.
- **Without a list of styles, every page looks the same.** Asking for "a nice design" gives you the same page each time. Eleven clear styles fixed that.
- **Check first, then publish.** An AI can stop in the middle of a page. The factory looks for the end of the file before anything goes online.

## Words used here

| Word | Meaning |
|---|---|
| AI chat | ChatGPT, Claude, Gemini and similar |
| HTML | The file a web page is made of |
| Test address | A web address for looking at a page before it goes on the real one |

<details>
<summary><b>For developers</b></summary>

### Built with

| Part | Tools |
|---|---|
| The page | Plain HTML and JavaScript, no libraries |
| The checks | `docs/factory.js`, the same file in the browser and in the tests |

### Run it

```bash
node --test tests/factory.test.js
```

To see the page on your computer, serve the `docs` folder with any web server and open it. The garage button doesn't work if you open the file directly.

### Folders

- `docs/` the web page, the video and the two examples
- `tests/` 9 tests, run on Windows, Linux and Mac
- `screenshots/` the pictures on this page

### Known limits

- One page, in British English
- The checks read the file as text. They don't open it on a phone
- I changed the garage's phone number to one that can't belong to anybody
- The examples load fonts from Google, and the garage loads Tailwind and Font Awesome from their own servers

</details>
