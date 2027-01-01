[日本語](README.md)

# Sobayonin (側用人, "personal chamberlain")

From the mail you've received, it shows **only what needs a reply**. It answers "What should I do?" and helps you draft replies. Mail is sent only when you press "Send".

Screen samples: https://jibundev.starship.jp/showcase.html

**It's free.** You are free to modify and redistribute it. Please be sure to keep the credit (Author: Kisaburo Yamada). If you feel like it, [donations](https://github.com/sponsors/takamitsu-ishioka) are welcome.

## Before you start

- **For now, it's for people who can set it up themselves.** You type commands and write configuration files. It has only been verified on the author's PC (Ubuntu inside Windows, and Chrome)
- **Part of your mail is passed to an AI (Anthropic's Claude).** Do not use it if you have things that must not be passed on, such as work mail
- The on-screen text is in Japanese only
- It's fine if you don't feel able to set it up yourself. [Tell the author](https://jibundev.starship.jp/services.html) what you want to do. We will build it together. You decide the price after you receive it (zero is fine)

## Getting started (mail only)

What you need: Ubuntu (WSL inside Windows is fine), Python 3, [Claude Code](https://code.claude.com/docs) (logged in; a paid plan is required), and mail readable over IMAP

1. Put [imc](https://github.com/takamitsu-ishioka/imc), the component that collects mail, in `~/imc`, and follow its README through the first sync
2. Get Sobayonin and copy the settings

       git clone https://github.com/takamitsu-ishioka/sobayonin.git
       cd sobayonin
       cp settings.local.tsv.template settings.local.tsv

3. Run it

       ./sobayonin_restart.sh settings.local.tsv

4. Open http://127.0.0.1:8950/ in your browser

After changing code or settings, or after restarting your PC, step 3 is all you need.

## What you can add

Rewriting the places set to `NONE` in `settings.local.tsv` adds features. While a setting remains `NONE`, that feature does not appear on screen.

| Name | What it enables | What to write |
|---|---|---|
| `senders_file` | Replies | `senders.local.tsv` (copy the `.template` and write which account's mail is replied to from which sender) |
| `links_file` | Tells the AI which URLs it may include in replies when using "Tidy up" | `links.local.tsv` (copy the `.template`) |
| `calendar_dir` | Google Calendar events | The folder of the calendar tool |
| `open_command` | Open saved HTML right away | A command that takes one file location and opens it |

The reply, calendar, and Chrome tools are in the author's toolbox. Set up only the ones you use, following each one's instructions.

    git clone --depth 1 https://github.com/takamitsu-ishioka/home-ide-developer.git ~/sobayonin_tools

- Replies: `~/sobayonin_tools/bin/smtp/smtp_message_send.sh` (requires an SMTP server that can send mail)
- Calendar: `~/sobayonin_tools/bin/gcal` (requires registration with Google Cloud)
- Chrome: `~/sobayonin_tools/bin/chrome.sh` (Ubuntu inside Windows only)

You can replace them with tools of your own, as long as they work with the same arguments.

## How it works, and what was decided

- The system: received mail (collected by `~/imc`) → `serve.py` → things that need a reply, and answers to questions
- The moment you open it, it's an inbox; once you start using it, it's a dialogue. The first screen is responsible for what can be understood at a glance
- "What should I do?" asks one quickly answerable question at a time, and at the end shows the things to do one at a time. It does not write summaries. This is because summaries leave the judgment of "does this apply to me?" to the reader
- "Show Sobayonin the screen" first lists the windows, then asks what you want about the chosen window (what to press next, what is this?, is this suspicious?, put it into Japanese, write your own). The person themselves always does the pressing
- "Schedule" shows 30 days of Google Calendar starting today, and lets you add, edit, and delete. Writing happens only when a person presses a button, and only the changed fields are written
- "Consult the AI" is available for both mail and events. When you ask, only that one item is passed to the AI. The AI can neither write nor send; it answers which button you should press
- Even after a reload, the place you had open, the text you were writing, and the consultation come back (the browser remembers them for 14 days). The only thing that doesn't come back is the screen you were showing
- "Back to the start" (最初に戻る) returns to the first screen in one press, however deep you are, and clears the dialogue. "Undo that" (元に戻したい) brings back both the dialogue and what you were writing
- Esc while the AI is thinking stops it. At any other time, Esc goes back one step. Sending cannot be stopped midway
- A sequence of things you asked for can be turned into a button ("Make the current steps into a button?"). A program executes them in order; the AI only reads and writes
- The left column is a tree. The top level can be opened and closed, and any item can be renamed (leaving it empty restores the original name)
- "I want to reply with a quote" puts `>` on every line of the original so that you can write replies in between. No AI is used
- "Tidy up" has the AI fix only your own text in the reply. `TODO:` lines become instructions to the AI. `serve.py` restores the quotes as they were, and removes URLs that are neither in `links.local.tsv` nor in your own text
- Buttons use the user's words ("I want to reply", "Done with it"), and Sobayonin's words are only "Please do ..." and "I did ...". A bare "Do ..." is not used, because it's unclear who does it
- Filtering is done by scripts; only judgment and wording are done by the AI. Ads, automated notices, suspicious mail, and already-replied mail are removed by rules, and the AI looks only at the rest
- It is deliberately built as a single lump. Where to split it will be decided after using it makes that visible

Tests: `tests/run.sh 18950` (requires Node.js. Touches neither real mail nor the AI)

## Safeguards

- It neither deletes mail nor marks it as read. The only thing it sends is replies, and only when a person has looked at the recipient and body and pressed "Send". The recipient cannot be changed from the screen or by the AI. Only one reply per message
- The screen can be opened only within this PC (127.0.0.1)
- **Part of your mail is passed to the AI (Anthropic).** Namely, the mail being judged for whether it needs a reply, and mail related to your question. Digits of authentication codes in mail are masked
- The screen you showed and what you talked about are remembered by the browser until you choose "End this", and are passed to the AI only when you press a request or "What next?". The image is not stored anywhere; only words are kept in the original dialogue record. Personal information visible on screen cannot be masked
- Both mail contents and AI answers are shown on screen as plain text only. The AI is given no tools, so it cannot execute instructions written in mail or on screen. Saving to a file and opening it is done by `serve.py`, not the AI, when a person presses a button
- Only HTML, XML, and text are saved, without overwriting. HTML is converted before saving into a form where embedded programs don't run and no communication with the outside is possible

## What it remembers (`_state/`, not put in git)

| File | Contents |
|---|---|
| dialogue.tsv | Original record of the dialogue |
| sent.tsv | Original record of sent replies (one line is also written before sending) |
| finished.tsv | Items for which "Done with it" was pressed |
| buttons.tsv | Names and steps of the buttons you made. Once deleted, they can't be recovered |
| names.tsv | Names given to items in the left column |
| calendar.tsv | Record of events added, edited, and deleted. The contents of deleted events also remain |
| judgements.tsv | The AI's judgments. Can be rebuilt even if deleted |

## Not yet available

- LINE, Slack, SMS
- Fetching new mail (fetching is done by `~/imc/imc_fetch.sh`; restart afterwards to reload)
- Sending to new recipients, second replies, attachments
