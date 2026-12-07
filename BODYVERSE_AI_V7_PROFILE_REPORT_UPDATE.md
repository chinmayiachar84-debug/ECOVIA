# BODYVERSE AI V7 — Profile & Reports Update

## Changes
- Removed the profile setup/status section and profile form from Lifestyle Log. Lifestyle Log now focuses on daily habit check-ins.
- Preserved the existing saved profile keys in browser localStorage (`bodyverse-profile-name`, `bodyverse-profile-age`, `bodyverse-profile-goal`); this update does not clear previously saved profile details.
- Added a Saved User Profile section to the Reports page showing name, age, and wellness goal.
- Added the same profile details to the exported PDF report.

## Storage note
Profile details are stored in the browser on the same device/browser. They are not cloud-synced or associated with authenticated user accounts. Clearing browser site data or switching browsers/devices may make them unavailable.

## Run
From the inner `ECOVIA` folder:
```bash
npm install
npm run dev
```
