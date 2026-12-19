// Capacitor configuration for building DUELBOX as a fullscreen Android APK.
// Note: Used automatically by .github/workflows/build-apk.yml when building the APK.
const config = {
  appId: 'com.duelbox.arcade',
  appName: 'DUELBOX',
  webDir: 'dist',
  backgroundColor: '#182230',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#182230',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 600,
      launchAutoHide: true,
      backgroundColor: '#182230',
      showSpinner: false,
    },
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
      backgroundColor: '#182230',
    },
  },
};

export default config;
