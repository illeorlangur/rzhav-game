#!/usr/bin/env bash
# Готовит Android-проект: шрифты, платформа Capacitor, ориентация, полноэкранный режим, иконка.
set -e
mkdir -p www/fonts
cp node_modules/@fontsource/russo-one/files/russo-one-{cyrillic,latin}-400-normal.woff2 www/fonts/
cp node_modules/@fontsource/rubik/files/rubik-{cyrillic,latin}-{500,700}-normal.woff2 www/fonts/
[ -d android ] || npx cap add android
RES=android/app/src/main/res
JAVA=android/app/src/main/java/com/rzhav/deltagame
sed -i 's|android:name=".MainActivity"|android:name=".MainActivity"\n            android:screenOrientation="sensorLandscape"|' android/app/src/main/AndroidManifest.xml
cp tools/MainActivity.java $JAVA/MainActivity.java
cp tools/ic_launcher_foreground.xml $RES/drawable/ic_launcher_foreground.xml
rm -f $RES/mipmap-*/ic_launcher_foreground.png $RES/drawable-v24/ic_launcher_foreground.xml
sed -i 's|@mipmap/ic_launcher_foreground|@drawable/ic_launcher_foreground|' $RES/mipmap-anydpi-v26/ic_launcher*.xml
sed -i 's|#FFFFFF|#3A2638|' $RES/values/ic_launcher_background.xml
find $RES -name splash.png -delete
cp tools/splash.xml $RES/drawable/splash.xml
npx cap sync android
