# BODYVERSE AI V4 – Shared Theme and Food Scanner

- Applied the Multi-Agent page's soft lavender and teal palette across the application.
- Replaced the Digital Twin dashboard's Orchestrator Intelligence Brief panel beside the 3D human model with a Food & Nutrition Scanner.
- Added camera capture / photo upload and server-side Gemini image analysis.
- Scanner results show estimated serving, calories, protein, carbohydrates, fat, fibre and other identifiable nutrients.
- Food estimates are explicitly approximate and depend on visible portion/ingredients.

## Food scanner setup
The scanner requires a working backend and a Gemini API key configured in BODYVERSE settings or server environment. Browser camera/file capture requires a secure context (localhost is supported). If Gemini is not configured, the scanner displays a setup message rather than inventing nutrition results.

## Run
From the inner ECOVIA folder:

```powershell
npm install
npm run dev
```
