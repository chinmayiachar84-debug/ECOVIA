# Enable BODYVERSE AI food-photo scanning

The food scanner calls Gemini from the backend. It cannot analyse images until a valid Google Gemini API key is configured. The project cannot include or generate a key on your behalf.

## Option A — Add the key in the website
1. Start the app with `npm run dev` from the folder containing `package.json`.
2. Open BODYVERSE AI and click the Settings (gear) button in the top header.
3. Paste your own Gemini API key into **Gemini API key**.
4. Click **Apply AI Settings** and wait for the verification message.
5. Return to Digital Twin and upload/capture a food photo.

The key is kept in the backend process memory and is cleared when that server process restarts. You must add it again after restarting the backend.

## Option B — Keep the key in a local server environment file
1. In the `ECOVIA` folder (same folder as `package.json`), copy `.env.example` to `.env`.
2. Set `GEMINI_API_KEY=your_actual_key` in `.env`.
3. Save the file and restart `npm run dev`.
4. Do not upload `.env`, commit it to Git, or share screenshots containing the key.

If scanning still fails after the key is configured, open Settings and use **Test Gemini**. A rejected key, disabled API/billing, model access issue, or network error must be resolved with the exact verification message.

Food estimates from a photograph are approximate, particularly when portion size, ingredients, sauces or cooking oil are hidden. They are not laboratory measurements.
