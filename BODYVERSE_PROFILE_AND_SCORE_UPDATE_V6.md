# BODYVERSE AI V6 – Profile and Score Explanation Update

## Included changes
- Updated the Settings button to a clearer violet icon/button treatment.
- Improved Settings modal typography and contrast.
- Added a Digital Twin profile card with name, age, height, weight, and wellness goal.
- Profile details are saved in browser localStorage and restored when the same browser is reopened.
- Added an expandable explanation of the six system score inputs and how the rule-based scores are produced.

## Important data-storage note
The profile card currently stores profile details in the browser on the current device only. The app does not currently have user login or per-user profile records in its server database, so this is not cloud sync and other devices/browsers will not see the profile. The profile fields are not currently inputs to the body-system score formulas; those formulas use lifestyle-log entries and physiology-agent adjustments.

## Score explanation
The score calculation is in `server/agents/orchestrator.ts` (`computeSystemScores`). It combines system-specific starting values with weighted additions/subtractions from lifestyle log fields and physiology-agent hints, rounds the result, and clamps it to the configured range. `strainLoad` is calculated from `100 - vitalityIndex` with bounds. These are illustrative, unvalidated lifestyle estimates, not measurements, clinical scores, diagnoses, or proof of causation.

## Run
From the inner `ECOVIA` folder:

```bash
npm install
npm run dev
```
