# Keep JS Bridge methods for WebView
-keepclassmembers class com.goalverse.app.MainActivity$AndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
