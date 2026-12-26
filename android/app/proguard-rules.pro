# Keep PHANTOM classes needed for runtime stability
-keepattributes *Annotation*
-keepclassmembers class com.phantom.browser.WebViewManager$PhantomBridge {
    @android.webkit.JavascriptInterface <methods>;
}
