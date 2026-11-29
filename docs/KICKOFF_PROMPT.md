# Claude Code kickoff prompt: Paalala next phases

Copy this into Claude Code in the Paalala repo. Attach the v1.0 plan PDF and `docs/Paalala_Next_Phases_Plan.pdf`.

```text
Continue "Paalala: Voice Scheduler" following the attached plans
(Paalala_Voice_Scheduler_Plan.pdf and docs/Paalala_Next_Phases_Plan.pdf).
Stack stays: Vite + React + TypeScript + Tailwind + Framer Motion + Zustand.
Rules:
- Every feature works by voice AND by typing. Always preview before saving.
- No image files or pixel art. Draw everything with CSS, SVG and icons.
- Use the CSS variables from the Visual Style Guide. Never hard-code a color in a component.
- Mobile-first (360px wide), then tablet and desktop.
- Bump the localStorage data version to 2 and migrate v1 data.
- Phase 6: money parser (amounts in digits, "k", pesos and Tagalog words like
  "isang libo"; categories; budgets) with unit tests (at least 50 sentences,
  plus sentences that must NOT be money), expense preview, Budget tab.
- Phase 7: questions - how long until, countdown (incl. Pasko, Bagong Taon),
  duration, what's next, time, date, help - with unit tests, answered out loud.
- Phase 8: Loading page, Home page, Developer page (about the developer,
  parser playground, device check, sample data, command reference), More menu.
- Keep all existing tests passing. Commit after each phase, push, and stop so I can review.
```
