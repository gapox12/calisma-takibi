#!/usr/bin/env bash
# APK'yı derler ve imzalar. Kullanım: ANDROID_HOME=... KEYSTORE=... KEYPASS=... android/build.sh <versionCode> <versionName>
set -euo pipefail
cd "$(dirname "$0")"
VC=${1:?versionCode}; VN=${2:?versionName}; DBG=${3:-}
BT=$ANDROID_HOME/build-tools/36.0.0; JAR=$ANDROID_HOME/platforms/android-34/android.jar; O=$(mktemp -d)
"$BT/aapt2" compile --dir res -o "$O/res.zip"
"$BT/aapt2" link --java "$O/gen" -o "$O/base.apk" -I "$JAR" --manifest AndroidManifest.xml -A assets --min-sdk-version 26 --target-sdk-version 34 --version-code "$VC" --version-name "$VN" ${DBG:+--debug-mode} -0 mp3 "$O/res.zip"
mkdir "$O/cls"
javac -nowarn -encoding UTF-8 -source 8 -target 8 -bootclasspath "$JAR:$BT/core-lambda-stubs.jar" -d "$O/cls" $(find src "$O/gen" -name '*.java')
"$BT/d8" --release --lib "$JAR" --min-api 26 --output "$O" $(find "$O/cls" -name '*.class')
(cd "$O" && zip -q base.apk classes.dex)
"$BT/zipalign" -f 4 "$O/base.apk" "$O/al.apk"
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --out calisma-takibi.apk "$O/al.apk"
rm -f calisma-takibi.apk.idsig; rm -rf "$O"; ls -la calisma-takibi.apk
