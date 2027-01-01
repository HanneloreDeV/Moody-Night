#!/usr/bin/env bash
# Builds the Moody night Android TV APK without Gradle.
# Needs: JDK 17 (JAVA_HOME) and an Android SDK (ANDROID_SDK_ROOT) with
# platforms;android-34 and build-tools;34.0.0.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(dirname "$here")"
sdk="${ANDROID_SDK_ROOT:?Set ANDROID_SDK_ROOT to your Android SDK folder}"
jdk="${JAVA_HOME:?Set JAVA_HOME to a JDK 17 folder}"
# Accept both C:/... and /c/... paths in Git Bash.
sdk_unix="$(cygpath -u "$sdk")"
jdk_unix="$(cygpath -u "$jdk")"
if [[ "$sdk" == /* ]]; then sdk_win="$(cygpath -m "$sdk")"; else sdk_win="${sdk//\\//}"; fi
if [[ "$jdk" == /* ]]; then jdk_win="$(cygpath -m "$jdk")"; else jdk_win="${jdk//\\//}"; fi

build="$here/build"
app="$here/app/src/main"
build_tools="$sdk_win/build-tools/34.0.0"
android_jar="$sdk_win/platforms/android-34/android.jar"
export JAVA_HOME="$jdk_win"
export PATH="$jdk_unix/bin:$sdk_unix/build-tools/34.0.0:$PATH"

echo "1/6 Build the web app"
(cd "$root" && npm run build >/dev/null)

echo "2/6 Copy the TV web build into the app assets"
rm -rf "$app/assets/www" "$build"
mkdir -p "$app/assets/www" "$build/classes" "$build/dex" "$build/gen"
cp -R "$root/dist/." "$app/assets/www/"
rm -rf "$app/assets/www/index.html"

echo "3/6 Compile resources"
aapt2 compile --dir "$app/res" -o "$build/res.zip"
aapt2 link \
  -I "$android_jar" \
  --manifest "$app/AndroidManifest.xml" \
  -o "$build/base.apk" \
  --java "$build/gen" \
  --min-sdk-version 21 \
  --target-sdk-version 34 \
  "$build/res.zip"

echo "4/6 Compile Java"
mapfile -t sources < <(find "$build/gen" "$app/java" -name '*.java')
javac -encoding UTF-8 -source 8 -target 8 -Xlint:-options \
  -classpath "$android_jar" \
  -d "$build/classes" "${sources[@]}"

echo "5/6 Make classes.dex"
find "$build/classes" -name '*.class' | while IFS= read -r file; do cygpath -m "$file"; done > "$build/classes.txt"
"$jdk_unix/bin/java" -cp "$build_tools/lib/d8.jar" com.android.tools.r8.D8 \
  --lib "$android_jar" --min-api 21 --output "$build/dex" @"$build/classes.txt"
# Add the web assets and dex with forward-slash zip paths. (aapt2 link -A on
# Windows can write backslash paths, which Android's AssetManager cannot open.)
jar uf "$build/base.apk" -C "$build/dex" classes.dex
jar uf "$build/base.apk" -C "$app/assets" www
zipalign -f 4 "$build/base.apk" "$build/aligned.apk"

echo "6/6 Sign"
keystore="$here/keystore/moody-night-tv.keystore"
if [ ! -f "$keystore" ]; then
  mkdir -p "$(dirname "$keystore")"
  keytool -genkeypair -v -keystore "$keystore" -storepass moodynight -keypass moodynight \
    -alias moodynight -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Moody night TV, O=Moody night, C=NL" >/dev/null
fi
keystore_win="$(cygpath -m "$keystore")"
"$jdk_unix/bin/java" -jar "$build_tools/lib/apksigner.jar" sign --ks "$keystore_win" --ks-key-alias moodynight \
  --ks-pass pass:moodynight --key-pass pass:moodynight \
  --out "$here/moody-night-tv.apk" "$build/aligned.apk"
"$jdk_unix/bin/java" -jar "$build_tools/lib/apksigner.jar" verify --print-certs "$here/moody-night-tv.apk" | head -3
echo "APK: $here/moody-night-tv.apk"
