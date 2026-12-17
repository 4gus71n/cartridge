# WebView bridge: methods are called by name from game JS.
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
# Ktor references JVM-only classes that don't exist on Android.
-dontwarn org.slf4j.**
-dontwarn java.lang.management.**
