# Paalala: Voice Scheduler

**Sabihin mo, ipapaalala ko.** Schedule tasks, meetings and reminders by voice in English, Tagalog or Taglish.

> “Paalala bukas alas tres ng hapon, meeting with client, remind me 30 minutes before.”
> → **Meeting with client · Tomorrow 3:00 PM · Reminder 2:30 PM** → say “Oo” → *“Na-save. Bukas, alas tres ng hapon.”*

## Open it / share it

| | Link |
|---|---|
| **Live app** (send this link) | `https://kenaya22.github.io/Paalala-Voice-Scheduler/` |
| **Download, one file** (double-click to open) | [paalala.html](https://github.com/Kenaya22/Paalala-Voice-Scheduler/releases/download/latest/paalala.html) |
| **Download, full web build** | [paalala-app.zip](https://github.com/Kenaya22/Paalala-Voice-Scheduler/releases/download/latest/paalala-app.zip) |

The live link needs GitHub Pages set to the workflow once: **Settings → Pages → Build and deployment → Source: “GitHub Actions”**. Don't use “Deploy from a branch”, because that publishes the raw source files and shows a blank page. Then re-run the *Test, build & deploy* workflow (Actions tab). Every push after that updates the site and the download files automatically.

On a phone, open the live link in Chrome and choose **Add to Home screen** so Paalala works like an app and works offline.

## New in v2.2: the new look

- **Premium "Gabi Calm" UI:** soft glowing background orbs, frosted-glass cards, gradient buttons with a shine sweep, a floating glass tab bar with a sliding active pill, gradient icon chips, and a mic with a spinning color ring while it listens. Dark mode becomes a deep indigo night.
- **K&A Studios artwork:** the creator portrait on the Creator page, the night-sky Loading page with the mic inside the glowing moon, and the new app icon (home screen, favicon, PWA). The artwork is in `src/assets/`, and it's bundled into both the web app and the single-file download.
- Reduced-motion users get the same look without the animation.

## New in v2.1

- **It asks when something is missing.** Say “schedule for 12 o'clock” and it asks *“Ano ang ipapaalala ko?”*. Say “Paalala magsasaing ako” and it asks *“Anong oras? O buong araw?”*, then *“Isang beses lang ba, o araw-araw?”*, then *“Priority ba ito?”*. Answer by voice (the mic turns on after each question) or tap a choice; say “Save” anytime to stop asking.
- **Priority.** Say “importante”, “urgent” or “priority”, or answer “Oo” to the question. Priority items get a red flag, come first in Tasks, and their notification says “Priority”.
- “Isang beses lang / one time” and “buong araw / all day” are understood, so it won't ask again.
- You can turn each question on or off in **Settings → Voice**.
- **Creator page** is now *K&A Studios*. Image prompts for the creator portrait, the loading screen and the app icon are in [`docs/IMAGE_PROMPTS.md`](docs/IMAGE_PROMPTS.md).

## New in v2.0

- **Budget by voice.** Say “Gumastos ako ng 250 sa lunch”, “Spent 1,500 on groceries” or “Natanggap ko ang sweldo 25,000”. It previews before saving, and amounts can be ₱1,500, 1.5k, 500 pesos or “isang libo’t limang daan”.
- **Budgets.** Say “Budget ko sa pagkain 5000”, then ask “Magkano natitira sa budget ko?”. It tells you how much is left and how much per day. Bars turn amber at 80% and red when you go over.
- **Ask anything.** “Gaano katagal pa bago meeting?”, “Ilang araw pa bago Pasko?”, “Ano susunod ko?”, “Gaano katagal ang meeting?”, “Anong oras na?”, and “Help” for the list of commands.
- **New pages.** A **Loading** page (glowing mic on an indigo night), a **Home** page (mic hero, quick questions, what's next, monthly spending) and a **Developer** page (about the developer, a parser playground, a device check, sample data and the command reference).
- **Phone navigation.** Home · Today · Tasks · Budget · More (Calendar, History, Settings, Developer).
- Plan and kickoff prompt: [`docs/Paalala_Next_Phases_Plan.pdf`](docs/Paalala_Next_Phases_Plan.pdf) · [`docs/KICKOFF_PROMPT.md`](docs/KICKOFF_PROMPT.md).

To put your own name on the Developer page, edit `src/config.ts`.

## What it does

- **Voice + typing.** Hold or tap the mic, or type. Typing always works (iPhone Safari has limited voice support).
- **Understands Taglish.** ngayon, mamaya, bukas, sa makalawa, Lunes–Linggo, “Dec 5”, “ika-5 ng Disyembre”, 3pm, alas tres, alas otso y medya, tanghali, hatinggabi, ng umaga/hapon/gabi, “in 10 minutes”, ranges like “2-4pm”.
- **Repeats.** araw-araw, tuwing Lunes at Huwebes, every weekday, tuwing 15 at 30 (payday style, falls on the last day in short months), buwan-buwan, taon-taon.
- **Always previews first.** It shows what it heard and the exact date and time before saving. You can edit it, say “Palitan ng 4pm”, or tap Undo.
- **Ask and edit by voice.** “Ano schedule ko bukas?”, “Kailan ako free this week?”, “Ilipat yung meeting sa 4pm”, “Cancel yung dentist” (asks first), “Tapos na yung report”.
- **Tabs.** Today (timeline with a live now-line), Calendar (week and month), Tasks (Overdue / Today / This week / Later / Someday, drag to reorder), History (every command and what it created), Settings.
- **Reminders.** Notifications with Done and Snooze (5 min, 15 min, 1 hour, tomorrow), quiet hours, an optional morning briefing read aloud, and `.ics` export to your phone calendar.
- **Gabi Calm** light and dark themes. Everything is drawn with CSS, SVG and icons, with no image files.
- **Private.** Data stays in your browser (localStorage, versioned). No account and no server. In Chrome, speech is turned into text by Google's speech service, and Settings says so.

### Reminder reliability

Browsers can only ring while Paalala is open or running in the background. Installing it to the home screen helps most. Reminders that were missed while the phone slept show up as soon as you open the app (up to 12 hours back). For must-not-miss items, use **Calendar → .ics** to add them to your phone's calendar too.

## Develop

```bash
npm install
npm run dev        # local dev server
npm test           # 314 unit tests (Taglish schedule, money and question parsers; repeats, reminders, budget, free time, .ics)
npm run build      # production build → dist/
npm run package    # dist/ + single-file dist-single/paalala.html + paalala-app.zip
```

Stack: Vite + React + TypeScript, Tailwind CSS with CSS-variable design tokens, Framer Motion, Zustand, lucide-react, date-fns, vite-plugin-pwa (service worker), Vitest, Web Speech API (`fil-PH` / `en-PH`) and speechSynthesis.

```
src/
  voice/      recognizer.ts, speak.ts, parser/ (intent, tagalogTime, dates, repeat, title, numbers, money, questions)
  logic/      schedule.ts, repeat.ts, freeTime.ts, reminders.ts, budget.ts, ics.ts, format.ts, match.ts
  app/        commands.ts (command flow), answers.ts (questions + money), engine.ts (reminders), hooks.ts
  components/ MicButton, PreviewCard, Timeline, ItemRow, WeekStrip, BottomSheet, ItemSheet, ItemForm, …
  screens/    Splash (loading), Onboarding, Home, Today, Calendar, Tasks, Budget, History, Settings, Developer, More
  sw.ts       service worker (offline + notification buttons)
  styles/tokens.css
```

## Build phases (all done)

| Phase | Deliverable | Version |
|---|---|---|
| 1. Parser | Taglish date/time parser with 150+ test sentences, typed add, Today timeline | v0.1 |
| 2. Voice | Mic button, recognition, preview card, voice replies, History log | v0.2 |
| 3. Calendar | Calendar and Tasks tabs, repeat rules, edit/move/cancel by voice | v0.3 |
| 4. Reminders | Notifications, snooze, quiet hours, morning briefing, .ics export | v0.4 |
| 5. Polish | Free-time finder, dark mode, onboarding, PWA | v1.0 |
| 6. Budget | Money parser, expense preview, budgets, Budget tab | v1.5 |
| 7. Ask anything | How long until, countdown, duration, what's next, time/date, help | v1.8 |
| 8. Pages | Loading page, Home page, Developer page, More menu | v2.0 |
