# Moody night for Android TV / Google TV

A small Android TV app that shows Moody night on the TV. **Play in Stremio** opens the **Stremio TV app** on the same TV with that title's detail page (`stremio:///detail/{movie|series}/{imdbId}`). Stremio for Android TV must be installed on the TV (`com.stremio.one`).

## Install on the TV (sideload)

The APK is `android-tv/moody-night-tv.apk`.

### Option A: ADB from this PC

1. On the TV: **Settings → System → About → Android TV OS build** and press OK 7 times to unlock Developer options.
2. **Settings → System → Developer options → USB debugging / Network debugging** → On.
3. Find the TV's IP address in **Settings → Network & Internet**.
4. On the PC:

   ```bash
   adb connect <TV-IP>:5555
   adb install -r android-tv/moody-night-tv.apk
   ```

   If the TV asks to allow debugging, choose **Always allow**.

5. The app **Moody night** appears on the Google TV home screen under Apps.

### Option B: Downloader app on the TV

1. Install **Downloader** (by AFTVnews) on the TV from the Play Store.
2. Serve the APK from this PC on the same Wi-Fi network:

   ```bash
   cd android-tv
   python -m http.server 8123
   ```

3. In Downloader, open `http://<PC-IP>:8123/moody-night-tv.apk` and install it.
4. Allow install from unknown sources for Downloader when asked.

## Rebuild the APK

The web page is bundled at build time, so rebuild after changing the web app.
Needs JDK 17 and an Android SDK with `platforms;android-34` and `build-tools;34.0.0`.

```bash
JAVA_HOME=/path/to/jdk-17 ANDROID_SDK_ROOT=/path/to/android-sdk bash android-tv/build.sh
```

The script builds the web app, copies `dist/` into `app/src/main/assets/www/`, compiles and signs the APK. The banner and icon are fixed files in `app/src/main/res/`.