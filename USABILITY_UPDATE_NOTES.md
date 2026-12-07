# BODYVERSE AI usability update

## Changes in this update
- Removed the Causal Engine navigation item and its page from the user interface.
- Removed the Digital Twin dashboard's Current Lifestyle Connections preview.
- Removed the Priority Twin Interventions panel from the system inspector.
- Added a Personal Profile form to Lifestyle Log (name, age, and main goal). Profile details are saved in the current browser using localStorage; this is a local profile, not account authentication or cloud sync.
- Simplified the Multi-Agent AI page so users see the purpose, stages, summaries, and findings rather than raw structured JSON payloads.
- Simplified What-If Lab by removing persisted simulation history and the tradeoffs/caveats panel from the visible interface. Scenario controls and current simulation result remain.
- Updated the interface to a calmer deep-forest/teal theme and increased the default base font size to 16px.

## Run locally
From the folder containing package.json:

```powershell
npm install
npm run dev
```

The `dev` script starts the API server and Vite frontend together. Keep the terminal open. Preserve your own `.env` file separately; this archive intentionally does not include secrets or local databases.

## Validation
`npm run typecheck` passed in the build workspace. `npm run build` could not be completed in this Linux workspace because the installed Vite executable had a permission issue; run `npm install` on your Windows machine before testing the build.
