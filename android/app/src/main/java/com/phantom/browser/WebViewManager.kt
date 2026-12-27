package com.phantom.browser

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Message
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebStorage
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader
import java.io.IOException

/**
 * Manages secure, app-scoped Android WebView configuration for both the
 * locally bundled PHANTOM Formula Sheet (assets/www via WebViewAssetLoader)
 * and the isolated Instagram Browser.
 *
 * Security & navigation invariants:
 * - Formula Sheet runs completely offline from APK assets — no Cloudflare or external host needed.
 * - Instagram and all HTTPS links clicked inside it stay inside PHANTOM's WebView.
 * - Never calls startActivity() for Chrome, Custom Tabs, or external Instagram apps.
 * - App-scoped WebView cookies, history, cache, and DOM storage remain separate from Chrome.
 * - No credential/token interception and no disabled SSL/TLS verification.
 */
class WebViewManager(private val context: Context) {

    private val localAssetLoader: WebViewAssetLoader = WebViewAssetLoader.Builder()
        .setDomain("appassets.androidplatform.net")
        .addPathHandler("/", LocalWwwPathHandler(context))
        .build()

    /**
     * Serves built static files from android/app/src/main/assets/www/ safely over a
     * virtual HTTPS origin so ES modules, KaTeX fonts, and localStorage work offline
     * with allowFileAccess = false.
     */
    private class LocalWwwPathHandler(private val context: Context) : WebViewAssetLoader.PathHandler {
        override fun handle(path: String): WebResourceResponse? {
            val cleaned = path.trimStart('/')
            if (cleaned.contains("..")) return null

            val assetPath = if (cleaned.isEmpty() || !cleaned.contains('.')) {
                "www/index.html"
            } else {
                "www/$cleaned"
            }

            return try {
                val inputStream = context.assets.open(assetPath)
                WebResourceResponse(guessMimeType(assetPath), "UTF-8", inputStream)
            } catch (_: IOException) {
                try {
                    val fallback = context.assets.open("www/index.html")
                    WebResourceResponse("text/html", "UTF-8", fallback)
                } catch (_: IOException) {
                    null
                }
            }
        }

        private fun guessMimeType(path: String): String {
            return when (path.substringAfterLast('.', "").lowercase()) {
                "html" -> "text/html"
                "js", "mjs" -> "application/javascript"
                "css" -> "text/css"
                "json" -> "application/json"
                "webmanifest" -> "application/manifest+json"
                "svg" -> "image/svg+xml"
                "png" -> "image/png"
                "jpg", "jpeg" -> "image/jpeg"
                "webp" -> "image/webp"
                "ico" -> "image/x-icon"
                "woff2" -> "font/woff2"
                "woff" -> "font/woff"
                "ttf" -> "font/ttf"
                "otf" -> "font/otf"
                else -> "application/octet-stream"
            }
        }
    }

    interface BridgeListener {
        fun onOpenInstagram(url: String)
        fun onReturnToFormulas()
        fun onExitBrowser()
        fun onClearHistory()
        fun onClearCache()
        fun onClearWebsiteData()
        fun onSetProtectedView(isProtected: Boolean)
        fun onSetAllowScreenshots(allow: Boolean)
        fun onSetAdultFilterEnabled(enabled: Boolean)
    }

    /**
     * Minimal, safe JavaScript bridge attached ONLY to the local PHANTOM Formula Sheet
     * WebView — NEVER attached to the Instagram WebView.
     */
    inner class PhantomBridge(private val listener: BridgeListener) {
        @JavascriptInterface
        fun openInstagram(url: String) {
            if (isSafeHttpsUrl(url)) {
                listener.onOpenInstagram(url)
            }
        }

        @JavascriptInterface
        fun returnToFormulas() {
            listener.onReturnToFormulas()
        }

        @JavascriptInterface
        fun exitBrowser() {
            listener.onExitBrowser()
        }

        @JavascriptInterface
        fun clearHistory() {
            listener.onClearHistory()
        }

        @JavascriptInterface
        fun clearCache() {
            listener.onClearCache()
        }

        @JavascriptInterface
        fun clearWebsiteData() {
            listener.onClearWebsiteData()
        }

        @JavascriptInterface
        fun setProtectedView(isProtected: Boolean) {
            listener.onSetProtectedView(isProtected)
        }

        @JavascriptInterface
        fun setAllowScreenshots(allow: Boolean) {
            listener.onSetAllowScreenshots(allow)
        }

        @JavascriptInterface
        fun setAdultFilterEnabled(enabled: Boolean) {
            listener.onSetAdultFilterEnabled(enabled)
        }

        @JavascriptInterface
        fun isNativeWebView(): Boolean = true
    }

    @SuppressLint("SetJavaScriptEnabled")
    fun configureFormulaWebView(
        webView: WebView,
        listener: BridgeListener,
        onPageReady: () -> Unit,
        onError: (String) -> Unit
    ) {
        applyBaselineSecurity(webView)
        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.cacheMode = WebSettings.LOAD_DEFAULT

        // Expose bridge strictly on PHANTOM's own local bundled Formula Sheet origin
        webView.addJavascriptInterface(PhantomBridge(listener), "PhantomAndroidBridge")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest?
            ): WebResourceResponse? {
                val uri = request?.url ?: return null
                return localAssetLoader.shouldInterceptRequest(uri)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return true
                return handleFormulaUrl(view, uri, listener)
            }

            @Deprecated("Deprecated in Java")
            override fun shouldOverrideUrlLoading(view: WebView?, url: String?): Boolean {
                val uri = url?.let { runCatching { Uri.parse(it) }.getOrNull() } ?: return true
                return handleFormulaUrl(view, uri, listener)
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                onPageReady()
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                if (request?.isForMainFrame == true) {
                    onError(error?.description?.toString() ?: "Unable to load Formula Sheet.")
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onCreateWindow(
                view: WebView?,
                isDialog: Boolean,
                isUserGesture: Boolean,
                resultMsg: Message?
            ): Boolean {
                val hitResult = view?.hitTestResult
                val extraUrl = hitResult?.extra
                if (!extraUrl.isNullOrBlank()) {
                    val uri = runCatching { Uri.parse(extraUrl) }.getOrNull()
                    if (uri != null && isSafeHttpsUrl(uri.toString())) {
                        if (isInstagramOrMetaHost(uri)) {
                            listener.onOpenInstagram(uri.toString())
                        } else {
                            view?.loadUrl(uri.toString())
                        }
                    }
                }
                return false
            }
        }
    }

    private fun handleFormulaUrl(
        view: WebView?,
        uri: Uri,
        listener: BridgeListener
    ): Boolean {
        val urlString = uri.toString()
        if (uri.host.equals("appassets.androidplatform.net", ignoreCase = true)) {
            return false
        }

        if (!isSafeHttpsUrl(urlString)) {
            val upgraded = upgradeOrUnwrapToHttps(uri)
            if (upgraded != null) {
                if (isInstagramOrMetaHost(Uri.parse(upgraded))) {
                    listener.onOpenInstagram(upgraded)
                } else {
                    view?.loadUrl(upgraded)
                }
            }
            return true
        }

        if (isInstagramOrMetaHost(uri)) {
            listener.onOpenInstagram(urlString)
            return true
        }

        return false
    }

    @SuppressLint("SetJavaScriptEnabled")
    fun configureInstagramWebView(
        webView: WebView,
        isAdultFilterEnabled: () -> Boolean,
        onProgressChanged: (Int) -> Unit,
        onPageFinished: () -> Unit,
        onUrlChanged: (String, String) -> Unit,
        onPermissionRequest: (PermissionRequest) -> Unit,
        onShowFileChooser: (ValueCallback<Array<Uri>>, WebChromeClient.FileChooserParams?) -> Boolean,
        onBlockedNavigation: (String) -> Unit,
        onError: (String) -> Unit
    ) {
        applyBaselineSecurity(webView)

        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.databaseEnabled = true
        webView.settings.cacheMode = WebSettings.LOAD_DEFAULT
        webView.settings.mediaPlaybackRequiresUserGesture = false
        webView.settings.setSupportZoom(true)
        webView.settings.builtInZoomControls = false
        webView.settings.displayZoomControls = false
        webView.settings.javaScriptCanOpenWindowsAutomatically = true
        webView.settings.setSupportMultipleWindows(true)

        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                onProgressChanged(newProgress)
            }

            override fun onPermissionRequest(request: PermissionRequest?) {
                if (request != null) {
                    onPermissionRequest(request)
                }
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                if (filePathCallback == null) return false
                return onShowFileChooser(filePathCallback, fileChooserParams)
            }

            override fun onCreateWindow(
                view: WebView?,
                isDialog: Boolean,
                isUserGesture: Boolean,
                resultMsg: Message?
            ): Boolean {
                val transport = resultMsg?.obj as? WebView.WebViewTransport ?: return false
                val tempWebView = WebView(context)
                tempWebView.webViewClient = object : WebViewClient() {
                    override fun shouldOverrideUrlLoading(
                        popupView: WebView?,
                        request: WebResourceRequest?
                    ): Boolean {
                        val popupUri = request?.url
                        if (popupUri != null && view != null) {
                            handleInstagramNavigation(view, popupUri, isAdultFilterEnabled, onBlockedNavigation)
                        }
                        popupView?.destroy()
                        return true
                    }

                    @Deprecated("Deprecated in Java")
                    override fun shouldOverrideUrlLoading(popupView: WebView?, url: String?): Boolean {
                        val popupUri = url?.let { runCatching { Uri.parse(it) }.getOrNull() }
                        if (popupUri != null && view != null) {
                            handleInstagramNavigation(view, popupUri, isAdultFilterEnabled, onBlockedNavigation)
                        }
                        popupView?.destroy()
                        return true
                    }
                }
                transport.webView = tempWebView
                resultMsg.sendToTarget()
                return true
            }
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return true
                return handleInstagramNavigation(view, uri, isAdultFilterEnabled, onBlockedNavigation)
            }

            @Deprecated("Deprecated in Java")
            override fun shouldOverrideUrlLoading(view: WebView?, url: String?): Boolean {
                val uri = url?.let { runCatching { Uri.parse(it) }.getOrNull() } ?: return true
                return handleInstagramNavigation(view, uri, isAdultFilterEnabled, onBlockedNavigation)
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                cookieManager.flush()
                if (!url.isNullOrBlank()) {
                    onUrlChanged(view?.title.orEmpty(), url)
                }
                onPageFinished()
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                if (request?.isForMainFrame == true) {
                    val message = error?.description?.toString()
                        ?: "Network error while loading page."
                    onError(message)
                }
            }
        }
    }

    private fun handleInstagramNavigation(
        view: WebView?,
        uri: Uri,
        isAdultFilterEnabled: () -> Boolean,
        onBlockedNavigation: (String) -> Unit
    ): Boolean {
        val scheme = uri.scheme?.lowercase() ?: return true

        if (scheme == "https" && !uri.host.isNullOrBlank()) {
            if (isAdultFilterEnabled()) {
                if (ContentSafetyFilter.isAdultUri(uri)) {
                    onBlockedNavigation(context.getString(R.string.adult_content_blocked))
                    return true
                }
                val safeUrl = ContentSafetyFilter.enforceSafeSearch(uri.toString())
                if (safeUrl != uri.toString()) {
                    view?.loadUrl(safeUrl)
                    return true
                }
            }
            return false
        }

        val internalHttps = upgradeOrUnwrapToHttps(uri)
        if (internalHttps != null) {
            if (isAdultFilterEnabled() && ContentSafetyFilter.isAdultUrl(internalHttps)) {
                onBlockedNavigation(context.getString(R.string.adult_content_blocked))
                return true
            }
            val finalUrl = if (isAdultFilterEnabled()) {
                ContentSafetyFilter.enforceSafeSearch(internalHttps)
            } else {
                internalHttps
            }
            view?.loadUrl(finalUrl)
            return true
        }

        onBlockedNavigation(context.getString(R.string.blocked_external_link))
        return true
    }

    private fun upgradeOrUnwrapToHttps(uri: Uri): String? {
        val scheme = uri.scheme?.lowercase() ?: return null
        return when (scheme) {
            "http" -> {
                if (uri.host.isNullOrBlank()) null
                else uri.buildUpon().scheme("https").build().toString()
            }
            "intent" -> {
                val parsed = runCatching {
                    Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME)
                }.getOrNull()
                val fallback = parsed?.getStringExtra("browser_fallback_url")
                if (!fallback.isNullOrBlank() && isSafeHttpsUrl(fallback)) {
                    fallback
                } else {
                    val dataUri = parsed?.data
                    if (dataUri != null && isSafeHttpsUrl(dataUri.toString())) {
                        dataUri.toString()
                    } else if (
                        dataUri != null &&
                        dataUri.scheme.equals("http", ignoreCase = true) &&
                        !dataUri.host.isNullOrBlank()
                    ) {
                        dataUri.buildUpon().scheme("https").build().toString()
                    } else {
                        null
                    }
                }
            }
            "instagram" -> {
                val path = uri.encodedPath?.trimStart('/').orEmpty()
                if (path.isNotEmpty() && !path.contains("..")) {
                    "https://www.instagram.com/$path"
                } else {
                    BuildConfig.INSTAGRAM_URL
                }
            }
            else -> null
        }
    }

    private fun applyBaselineSecurity(webView: WebView) {
        webView.settings.apply {
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            safeBrowsingEnabled = true
            useWideViewPort = true
            loadWithOverviewMode = true
            javaScriptCanOpenWindowsAutomatically = false
            setSupportMultipleWindows(false)
        }
    }

    fun isSafeHttpsUrl(url: String): Boolean {
        val uri = runCatching { Uri.parse(url) }.getOrNull() ?: return false
        return uri.scheme.equals("https", ignoreCase = true) && !uri.host.isNullOrBlank()
    }

    private fun isInstagramOrMetaHost(uri: Uri): Boolean {
        val host = uri.host?.lowercase() ?: return false
        return host == "instagram.com" ||
            host.endsWith(".instagram.com") ||
            host == "meta.com" ||
            host.endsWith(".meta.com") ||
            host == "facebook.com" ||
            host.endsWith(".facebook.com") ||
            host.endsWith(".fbcdn.net") ||
            host.endsWith(".fbsbx.com") ||
            host.endsWith(".cdninstagram.com")
    }

    fun clearBrowsingHistory(instagramWebView: WebView) {
        instagramWebView.clearHistory()
        instagramWebView.clearFormData()
    }

    fun clearWebViewCache(instagramWebView: WebView) {
        instagramWebView.clearCache(true)
    }

    fun clearWebsiteData(instagramWebView: WebView, onComplete: () -> Unit) {
        val cookieManager = CookieManager.getInstance()
        cookieManager.removeAllCookies {
            cookieManager.flush()
            WebStorage.getInstance().deleteAllData()
            instagramWebView.clearCache(true)
            instagramWebView.clearHistory()
            instagramWebView.clearFormData()
            onComplete()
        }
    }

    fun flushCookies() {
        runCatching { CookieManager.getInstance().flush() }
    }

    fun destroySafely(webView: WebView?) {
        webView ?: return
        webView.stopLoading()
        webView.webChromeClient = null
        webView.removeAllViews()
        webView.destroy()
    }
}
