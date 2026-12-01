# web-app

The Madmoon Deals customer website (madmoondeals.com), on the same API and accounts as the phone app. The plan, the owner's decisions and the order of work are in [PLAN.md](PLAN.md), how it looks and behaves in [DESIGN.md](DESIGN.md), and how the code is written in [PATTERNS.md](PATTERNS.md). In Claude Code, `/web-next` runs the next tasks of the plan.

It uses the phone app's own colours, fonts, logo and words straight from `../frontend` (nothing is copied), so a change in the app shows here too.

## Run it (VS Code terminal, in this folder)

```powershell
cd web-app
npm install          # the first time, and after pulling new code
npm run dev          # http://localhost:5175  (opens the Arabic site; /en for English)
```

| Command | What |
|---|---|
| `npm run dev` | The website on http://localhost:5175, reloading as you edit |
| `npm run typecheck` | Checks the TypeScript types |
| `npm run lint` | Checks the code style (and that pages use start/end, never left/right) |
| `npm test` | The unit tests |
| `npm run build` | Builds the website for the server |
| `npm start` | Runs the built website (port 3000, or `$env:PORT`) |
| `npm run e2e` | The browser tests (Playwright): starts its own API on port 4100 (database `madmoon_web_e2e_test`) and website on 5185, so `npm run dev` can keep running. `-- home` runs only `e2e/home.spec.ts`; `-- --project=phone-ar` one view; `-- --dev` uses the development server. The first time: `npx playwright install chromium` |

The pages are just a frame for now (W0, W1 and the start of W2 are done). The backend on port 4000 is needed from W2.2 on.
