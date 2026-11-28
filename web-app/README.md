# web-app

The Madmoon Deals customer website (madmoondeals.com), on the same API and accounts as the phone app. The plan, the owner's decisions and the order of work are in [PLAN.md](PLAN.md).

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
| `npm run build` | Builds the website for the server |
| `npm start` | Runs the built website (port 3000, or `$env:PORT`) |

The pages are just a frame for now (W0). The backend on port 4000 is needed from W3 on.
