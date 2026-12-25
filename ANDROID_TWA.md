# Packaging GRIT as an Android App (Trusted Web Activity / Bubblewrap)

GRIT is already configured as a monochrome PWA ready to wrap into an Android `.apk` / `.aab` using Google's **Bubblewrap** CLI.

## What Is Already Configured in the Repo
- PNG app icons (`192x192`, `512x512`, and `512x512` maskable) in `public/icons/`
- Updated `public/manifest.webmanifest`
- Offline navigation fallback (`public/offline.html`) in `public/sw.js`
- Dynamic Digital Asset Links endpoint at `/.well-known/assetlinks.json` (rewritten to `/api/well-known/assetlinks` via `next.config.ts`)
- Monochrome TWA template at `twa/twa-manifest.template.json`

## Prerequisites
- **JDK 21** (already installed on this machine at `C:\Program Files\Java\jdk-21.0.10`)
- **GRIT deployed on HTTPS** (for example, on Vercel with Supabase migrations applied)

## Step-by-Step Build

1. **Deploy GRIT to HTTPS** (Vercel) so your manifest URL is live:
   `https://YOUR-DOMAIN.vercel.app/manifest.webmanifest`

2. **Install Bubblewrap CLI** (globally or via `npx`):
   ```bash
   npm install -g @bubblewrap/cli
   ```

3. **Initialize the TWA Android project** inside `twa/`:
   ```bash
   mkdir -p twa && cd twa
   bubblewrap init --manifest https://YOUR-DOMAIN.vercel.app/manifest.webmanifest
   ```
   - Bubblewrap will automatically offer to download Android SDK command-line tools on first run if Android Studio is not installed.
   - Choose package ID (e.g. `xyz.grit.twa`), launcher name `GRIT`, theme/background `#0A0A0A`, and create your signing keystore (`android.keystore`). Keep `android.keystore` and its password backed up safely—do **not** commit it to Git!

4. **Build the APK & AAB**:
   ```bash
   bubblewrap build
   ```
   This outputs `app-release-signed.apk` (for direct install/testing on your phone) and `app-release-bundle.aab` (for Google Play Store).

5. **Extract your SHA-256 certificate fingerprint** (to remove the Chrome URL bar):
   ```bash
   keytool -list -v -keystore android.keystore -alias android
   ```
   Copy the `SHA256:` fingerprint (format `AA:BB:CC:...`).

6. **Enable Digital Asset Links on GRIT**:
   In your Vercel environment variables (and `.env` if self-hosted), set:
   ```env
   ANDROID_PACKAGE_NAME=xyz.grit.twa
   ANDROID_SHA256_FINGERPRINTS=AA:BB:CC:...
   ```
   Redeploy (or restart) so `https://YOUR-DOMAIN.vercel.app/.well-known/assetlinks.json` returns the verification JSON.

7. **Install on Android**:
   Transfer `app-release-signed.apk` to your phone (or run `adb install app-release-signed.apk`) and launch **GRIT** full-screen.
