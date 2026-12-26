# ARK Fieldbook

A local-first desktop companion for **ARK: Survival Evolved**. It includes a creature log, breeder stat notes, a pairing planner, a concise breeding guide, local JSON backup and restore, interface sounds, and user-initiated screen capture.

## Run as a desktop app

1. Install Node.js 20 or newer.
2. In this folder, run `npm install`.
3. Run `npm start` to open the desktop app.
4. Run `npm run dist` to build a Windows installer in `release/`, or `npm run dist:portable` for a portable Windows executable.

The app stores records in the local Electron browser profile. Use **Export data** to make a portable JSON backup. To share the app with other players, distribute the generated installer from `release/`.

## Automatic updates

The Windows NSIS build checks the configured GitHub Releases feed at startup, downloads a newer release in the background, and installs it when the player chooses **Restart to update** or next exits the app. A new install is required once for version 1.0.1 because earlier installers did not contain the updater. Future releases use the update flow.

The release repository is `Kusminjoonas-debug/fieldbook`. Push a version tag such as `v1.0.2` to run `.github/workflows/release.yml`; the workflow builds the NSIS installer and publishes the update metadata. Release builds currently use HTTPS and GitHub Releases without Windows Authenticode verification, so players should install only releases published by this repository owner. A code-signing certificate can be added later to restore Windows publisher verification.

Portable builds do not auto-update. Use the NSIS installer for players who want the in-app update flow.

## Screen capture

Choose **Capture screen** and then select the game/window in the operating-system picker. The captured image is previewed inside the app. It stays local and is not automatically processed with OCR.

## Notes

- This is an unofficial community companion and is not affiliated with Studio Wildcard.
- Breeding values depend on game version and server settings. The app deliberately leaves species-specific timing and temperature values to the player’s environment.
- Mutation counters show lineage totals; keep your own stat notes to identify which inherited stat is valuable.
- The optional field guide link opens the ARK community wiki.

