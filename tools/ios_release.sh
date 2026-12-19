#!/bin/sh
# Archive the iOS app, sign it for the App Store and (with `upload`) send it to App Store Connect.
#
#   tools/ios_release.sh          -> iosApp/build/Cartridge.xcarchive + export/Cartridge.ipa (nothing leaves the Mac)
#   tools/ios_release.sh upload   -> same, then uploads the build to App Store Connect / TestFlight
#
# Manual signing (the ASC API key can't cloud-sign): "Apple Distribution: Agustin Larghi (83HPK2Q69V)"
# from the login keychain + the App Store profile "Cartridge AppStore Links" for app.cartridge, installed in
# ~/Library/MobileDevice/Provisioning Profiles. Bump CURRENT_PROJECT_VERSION in
# iosApp/Configuration/Config.xcconfig before every upload.
set -e
cd "$(dirname "$0")/../iosApp"
PROFILE="Cartridge AppStore Links"
KEY_ID=DQZDK4GM9Z
ISSUER=93a91230-5f85-4fd4-9f2b-3f90c1d02ae1
OUT=build

rm -rf "$OUT/Cartridge.xcarchive" "$OUT/export"
xcodebuild -project iosApp.xcodeproj -scheme iosApp -configuration Release \
  -destination generic/platform=iOS -archivePath "$OUT/Cartridge.xcarchive" archive \
  CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY="Apple Distribution" PROVISIONING_PROFILE_SPECIFIER="$PROFILE"

DEST=export
[ "$1" = upload ] && DEST=upload
mkdir -p "$OUT/export"
cat > "$OUT/export/ExportOptions.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>$DEST</string>
  <key>signingStyle</key><string>manual</string>
  <key>teamID</key><string>83HPK2Q69V</string>
  <key>signingCertificate</key><string>Apple Distribution</string>
  <key>provisioningProfiles</key><dict><key>app.cartridge</key><string>$PROFILE</string></dict>
  <key>uploadSymbols</key><true/>
  <key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>
PLIST
xcodebuild -exportArchive -archivePath "$OUT/Cartridge.xcarchive" -exportPath "$OUT/export" \
  -exportOptionsPlist "$OUT/export/ExportOptions.plist" \
  -authenticationKeyID $KEY_ID -authenticationKeyIssuerID $ISSUER \
  -authenticationKeyPath "$HOME/secrets/AuthKey_$KEY_ID.p8"
echo "Done ($DEST)."
