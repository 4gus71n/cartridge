#!/bin/sh
# Bump the build number, build, upload to the stores and commit the bump. Never submits for review.
#
#   tools/release.sh android [track=internal] [status=draft]   -> Play (AAB copied to ~/.cartridge/releases/)
#   tools/release.sh ios                                       -> TestFlight (via tools/ios_release.sh upload)
#   tools/release.sh all                                       -> both
#
# Marketing versions (versionName / MARKETING_VERSION) are bumped by hand.
set -e
cd "$(dirname "$0")/.."
export SSL_CERT_FILE="${SSL_CERT_FILE:-/etc/ssl/cert.pem}"  # python.org Python ships without a CA bundle
GRADLE=composeApp/build.gradle.kts
XCCONFIG=iosApp/Configuration/Config.xcconfig

android() {
  vc=$(($(sed -n 's/.*versionCode = \([0-9]*\).*/\1/p' $GRADLE) + 1))
  vn=$(sed -n 's/.*versionName = "\(.*\)".*/\1/p' $GRADLE)
  sed -i '' "s/versionCode = [0-9]*/versionCode = $vc/" $GRADLE
  ./gradlew -q :composeApp:bundleRelease
  aab="$HOME/.cartridge/releases/cartridge-$vn-vc$vc.aab"
  cp composeApp/build/outputs/bundle/release/composeApp-release.aab "$aab"
  # ponytail: default draft because the app was never published; switch to completed after the first rollout.
  store-upload "$aab" com.cartridge.app "${1:-internal}" "${2:-draft}"
  git commit -q -m "release(android): $vn ($vc)" $GRADLE
}

ios() {
  b=$(($(sed -n 's/^CURRENT_PROJECT_VERSION=//p' $XCCONFIG) + 1))
  sed -i '' "s/^CURRENT_PROJECT_VERSION=.*/CURRENT_PROJECT_VERSION=$b/" $XCCONFIG
  tools/ios_release.sh upload
  git commit -q -m "release(ios): $(sed -n 's/^MARKETING_VERSION=//p' $XCCONFIG) ($b)" $XCCONFIG
}

case "$1" in
  android) shift; android "$@" ;;
  ios) ios ;;
  all) android; ios ;;
  *) sed -n '2,8p' "$0"; exit 1 ;;
esac
