# How to Download & Install Your Fullscreen CLASHPOP Android APK

Everything needed to package **CLASHPOP** as a fullscreen Android `.apk` (separate from DUELBOX with its own `com.clashpop.party` app ID) is set up in `capacitor.config.json`, `public/icon.svg`, `scripts/configure-android-fullscreen.mjs`, and `.github/workflows/build-apk.yml`.

## Option 1 — Direct `.apk` Download from GitHub (No Android Studio Needed)
1. **Push this project to GitHub** using the **GitHub** button in AI Studio.
2. GitHub automatically runs **Build CLASHPOP Android APK** (~2–3 minutes).
3. Download **`CLASHPOP-fullscreen.apk`** directly in one click from:
   - Your repository's **Releases** page (`https://github.com/<your-user>/<your-repo>/releases/latest/download/CLASHPOP-fullscreen.apk` — raw `.apk`, no unzipping needed), **or**
   - The **Actions → Build CLASHPOP Android APK → Artifacts (`CLASHPOP-Android-APK`)** section.

## Installing on Your Android Phone / Tablet
- Tap `CLASHPOP-fullscreen.apk` on your Android device to install directly as a standalone app alongside any older arcade apps (allow **Install unknown apps** for your browser or file manager if prompted).

## Option 2 — Direct Install from AI Studio / Browser (Instant)
- Tap **Get APK / Install App** in the top-right bar of the CLASHPOP start menu (or open the app URL in Android Chrome and choose **Install app**).
