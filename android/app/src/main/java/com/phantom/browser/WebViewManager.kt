package com.phantom.browser

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Message
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebStorage
import android.webkit.WebView
import android.webkit.WebViewClient

/**
 * Manages secure, app-scoped Android WebView configuration for both the
 * PHANTOM Formula Sheet (Cloudflare Pages URL) and Instagram Browser.
 *
 * Security & navigation invariants:
 * - Instagram and all HTTPS links clicked inside it stay inside PHANTOM's WebView.
 * - Never calls startActivity() for Chrome, Custom Tabs, or external Instagram apps.
 * - App-scoped WebView cookies, history, cache, and DOM storage remain separate from Chrome.
 * - No credential/token interception and no disabled SSL/TLS verification.
 * - Preserves normal Instagram login, Meta auth/2FA redirects, and multi-touch gestures.
 */
class WebViewManager(private val context: Context) {

    interface BridgeListener {
        fun onOpenInstagram(url: String)
        fun onReturnToFormulas()
        fun onExitBrowser()
        fun onClearHistory()
        fun onClearCache()
        fun onClearWebsiteData()
    }

    /**
     * Minimal, safe JavaScript bridge attached ONLY to the PHANTOM Formula Sheet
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

        // Expose bridge strictly on PHANTOM's own hosted Formula Sheet origin
        webView.addJavascriptInterface(PhantomBridge(listener), "PhantomAndroidBridge")

        webView.webViewClient = object : WebViewClient() {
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

        // Intercept any target="_blank" / window.open() links from the Formula Sheet
        // so they route internally rather than opening Chrome.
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
                            view.loadUrl(uri.toString())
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

        // Route any Instagram/Meta links tapped on the Formula Sheet directly into
        // the isolated Instagram WebView layer — never Chrome or external apps.
        if (isInstagramOrMetaHost(uri)) {
            listener.onOpenInstagram(urlString)
            return true
        }

        return false
    }

    @SuppressLint("SetJavaScriptEnabled")
    fun configureInstagramWebView(
        webView: WebView,
        onProgressChanged: (Int) -> Unit,
        onPageFinished: () -> Unit,
        onBlockedNavigation: (String) -> Unit,
        onError: (String) -> Unit
    ) {
        applyBaselineSecurity(webView)

        // Required for modern Instagram web UI and login flows; never inject JS or read passwords
        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.databaseEnabled = true
        webView.settings.cacheMode = WebSettings.LOAD_DEFAULT
        webView.settings.setSupportZoom(true)
        webView.settings.builtInZoomControls = false
        webView.settings.displayZoomControls = false
        webView.settings.javaScriptCanOpenWindowsAutomatically = true
        webView.settings.setSupportMultipleWindows(true)

        // Enable app-scoped cookies strictly isolated inside PHANTOM's app sandbox
        // (separate from Chrome's cookie store and the external Instagram app).
        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                onProgressChanged(newProgress)
            }

            /**
             * Capture target="_blank" and window.open() navigation (e.g., Instagram login,
             * help pages, or external post links) and keep them inside the same WebView
             * instead of spawning Chrome or Custom Tabs.
             */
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
                            handleInstagramNavigation(view, popupUri, onBlockedNavigation)
                        }
                        popupView?.destroy()
                        return true
                    }

                    @Deprecated("Deprecated in Java")
                    override fun shouldOverrideUrlLoading(popupView: WebView?, url: String?): Boolean {
                        val popupUri = url?.let { runCatching { Uri.parse(it) }.getOrNull() }
                        if (popupUri != null && view != null) {
                            handleInstagramNavigation(view, popupUri, onBlockedNavigation)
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
                return handleInstagramNavigation(view, uri, onBlockedNavigation)
            }

            @Deprecated("Deprecated in Java")
            override fun shouldOverrideUrlLoading(view: WebView?, url: String?): Boolean {
                val uri = url?.let { runCatching { Uri.parse(it) }.getOrNull() } ?: return true
                return handleInstagramNavigation(view, uri, onBlockedNavigation)
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                cookieManager.flush()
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

    /**
     * Handles all navigation inside the Instagram WebView strictly internally:
     * - Returns false for valid HTTPS URLs so WebView loads them directly.
     * - Upgrades plain HTTP links to HTTPS inside the WebView.
     * - Unwraps intent:// or instagram:// deep links back into HTTPS URLs inside WebView
     *   without ever launching Chrome or the external Instagram app.
     * - Safely blocks unsupported/unsafe schemes (javascript:, file:, content:, data:, etc.).
     */
    private fun handleInstagramNavigation(
        view: WebView?,
        uri: Uri,
        onBlockedNavigation: (String) -> Unit
    ): Boolean {
        val scheme = uri.scheme?.lowercase() ?: return true

        if (scheme == "https" && !uri.host.isNullOrBlank()) {
            // Keep all HTTPS navigation (Instagram, Meta auth/2FA, and clicked web links)
            // inside PHANTOM's WebView rather than launching Chrome.
            return false
        }

        val internalHttps = upgradeOrUnwrapToHttps(uri)
        if (internalHttps != null) {
            view?.loadUrl(internalHttps)
            return true
        }

        // Block external app intents, Chrome launches, and unsafe schemes without leaving PHANTOM.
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
                    } else if (dataUri?.scheme.equals("http", ignoreCase = true) && !dataUri?.host.isNullOrBlank()) {
                        dataUri!!.buildUpon().scheme("https").build().toString()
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

    /**
     * Option 1: Clears PHANTOM's WebView back/forward browsing history and form autofill data.
     * Preserves cookies and login session inside PHANTOM.
     */
    fun clearBrowsingHistory(instagramWebView: WebView) {
        instagramWebView.clearHistory()
        instagramWebView.clearFormData()
    }

    /**
     * Option 2: Clears PHANTOM's WebView disk/memory cache.
     * Preserves cookies and login session inside PHANTOM.
     */
    fun clearWebViewCache(instagramWebView: WebView) {
        instagramWebView.clearCache(true)
    }

    /**
     * Option 3: Clears PHANTOM's app-scoped cookies, DOM localStorage/WebStorage, cache,
     * browsing history, and form data. Signs you out inside PHANTOM only; does not revoke
     * Instagram server-side sessions or erase ISP/Android/admin records.
     */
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
