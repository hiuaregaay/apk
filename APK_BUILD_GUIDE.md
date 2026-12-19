# How to Download Your Fullscreen DUELBOX Android APK

Everything needed to package **DUELBOX** as a fullscreen Android `.apk` is already set up in this project (`capacitor.config.json`, `resources/icon.png`, `scripts/configure-android-fullscreen.mjs`, and `.github/workflows/build-apk.yml`).

## 3-Step APK Build on GitHub (No Android Studio Needed)
1. **Push this project to GitHub** using the **GitHub** button in AI Studio.
2. Open your repository on GitHub, click the **Actions** tab, and open **Build DUELBOX Android APK** (it starts automatically on push, or click **Run workflow**).
3. When it finishes (~3 minutes), scroll down to **Artifacts** and download **`DUELBOX-Android-APK`** → unzip it to get **`DUELBOX-fullscreen.apk`**.

## Installing on Your Android Phone / Tablet
- Transfer `DUELBOX-fullscreen.apk` to your Android device and tap it to install (allow **Install unknown apps** for your file manager/browser if prompted).
- The app launches straight into **immersive fullscreen** (hides status & navigation bars, keeps screen awake while playing, dark navy splash background with zero white flash, animated boot loader, and sliding arcade shutter transitions when opening or closing any game).

## Instant Web Fullscreen Option (Right Now)
- On Android Chrome, tap the **Install App** button in the top-right bar of the DUELBOX start menu (or Chrome menu → **Install app / Add to Home screen**) to play fullscreen offline right away.
