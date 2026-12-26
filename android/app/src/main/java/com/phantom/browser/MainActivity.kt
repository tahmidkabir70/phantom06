package com.phantom.browser

import android.content.Intent
import android.os.Bundle
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowManager
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import com.phantom.browser.databinding.ActivityMainBinding

/**
 * Primary PHANTOM Android Activity.
 *
 * Hosts two isolated WebView layers:
 * 1. Formula Sheet WebView (loads the configurable Cloudflare Pages URL)
 * 2. Instagram Browser WebView (loads https://www.instagram.com/ with app-scoped storage)
 *
 * Switching between layers keeps the Formula Sheet WebView alive in memory so its
 * exact scroll position is preserved on Return, Double Tap, or Two-Finger Swipe.
 */
class MainActivity : AppCompatActivity(), WebViewManager.BridgeListener {

    private lateinit var binding: ActivityMainBinding
    private lateinit var webViewManager: WebViewManager
    private lateinit var gestureSettings: GestureSettings
    private lateinit var gestureController: GestureController

    private var showingInstagram = false
    private var isPrivateViewActive = false
    private var launchingInternalActivity = false
    private var lastLoadedInstagramUrl: String? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        webViewManager = WebViewManager(this)
        gestureSettings = GestureSettings(this)

        val touchSlop = ViewConfiguration.get(this).scaledTouchSlop
        gestureController = GestureController(
            settings = gestureSettings,
            touchSlop = touchSlop,
            onReturnToFormulas = {
                runOnUiThread {
                    if (showingInstagram) {
                        returnToFormulaSheet(clearSecureFlag = true)
                    }
                }
            }
        )
        binding.instagramTouchContainer.gestureController = gestureController

        setupWebViews()
        setupControls()
        setupBackNavigation()

        val initialUrl = BuildConfig.PHANTOM_LOCAL_URL
        binding.formulaWebView.loadUrl(initialUrl)
    }

    private fun setupWebViews() {
        webViewManager.configureFormulaWebView(
            webView = binding.formulaWebView,
            listener = this,
            onPageReady = {
                binding.loadingOverlay.visibility = View.GONE
            },
            onError = { message ->
                showError("Formula Sheet offline or unreachable: $message")
            }
        )

        webViewManager.configureInstagramWebView(
            webView = binding.instagramWebView,
            onProgressChanged = { progress ->
                binding.browserProgress.progress = progress
                binding.browserProgress.visibility = if (progress in 1..99) View.VISIBLE else View.GONE
            },
            onPageFinished = {
                binding.loadingOverlay.visibility = View.GONE
                binding.errorContainer.visibility = View.GONE
            },
            onBlockedNavigation = { message ->
                Toast.makeText(this, message, Toast.LENGTH_SHORT).show()
            },
            onError = { message ->
                showError(message)
            }
        )
    }

    private fun setupControls() {
        binding.btnReturnFormulas.setOnClickListener {
            returnToFormulaSheet(clearSecureFlag = true)
        }

        binding.btnReload.setOnClickListener {
            binding.errorContainer.visibility = View.GONE
            if (showingInstagram) {
                binding.instagramWebView.reload()
            } else {
                binding.formulaWebView.reload()
            }
        }

        binding.btnStop.setOnClickListener {
            if (showingInstagram) {
                binding.instagramWebView.stopLoading()
            } else {
                binding.formulaWebView.stopLoading()
            }
            binding.browserProgress.visibility = View.GONE
        }

        binding.btnExitBrowser.setOnClickListener {
            exitBrowserExperience()
        }

        binding.btnGestureSettings.setOnClickListener {
            launchingInternalActivity = true
            startActivity(Intent(this, GestureSettingsActivity::class.java))
        }

        binding.btnClearData.setOnClickListener {
            showPrivacySessionDialog()
        }

        binding.btnRetryError.setOnClickListener {
            binding.errorContainer.visibility = View.GONE
            if (showingInstagram) {
                binding.instagramWebView.reload()
            } else {
                binding.formulaWebView.reload()
            }
        }

        binding.btnErrorReturn.setOnClickListener {
            binding.errorContainer.visibility = View.GONE
            returnToFormulaSheet(clearSecureFlag = true)
        }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (showingInstagram) {
                    if (binding.instagramWebView.canGoBack()) {
                        binding.instagramWebView.goBack()
                    } else {
                        returnToFormulaSheet(clearSecureFlag = true)
                    }
                } else if (isPrivateViewActive) {
                    returnToFormulaSheet(clearSecureFlag = true)
                } else if (binding.formulaWebView.canGoBack()) {
                    binding.formulaWebView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })
    }

    override fun onOpenInstagram(url: String) {
        runOnUiThread {
            if (!webViewManager.isSafeHttpsUrl(url)) {
                Toast.makeText(this, getString(R.string.invalid_url_message), Toast.LENGTH_SHORT).show()
                return@runOnUiThread
            }
            showingInstagram = true
            isPrivateViewActive = true
            // Hide browser screen from Android Recent Apps thumbnails and screenshots
            window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
            binding.errorContainer.visibility = View.GONE
            binding.formulaWebView.visibility = View.GONE
            binding.instagramTouchContainer.visibility = View.VISIBLE
            binding.browserToolbar.visibility = View.VISIBLE

            if (lastLoadedInstagramUrl == null || lastLoadedInstagramUrl != url) {
                lastLoadedInstagramUrl = url
                binding.loadingOverlay.visibility = View.VISIBLE
                binding.instagramWebView.loadUrl(url)
            }
        }
    }

    override fun onReturnToFormulas() {
        runOnUiThread {
            returnToFormulaSheet(clearSecureFlag = true)
        }
    }

    override fun onExitBrowser() {
        runOnUiThread {
            exitBrowserExperience()
        }
    }

    override fun onSetProtectedView(isProtected: Boolean) {
        runOnUiThread {
            isPrivateViewActive = isProtected
            if (showingInstagram || isPrivateViewActive) {
                window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
            } else {
                window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
            }
        }
    }

    override fun onClearHistory() {
        runOnUiThread {
            webViewManager.clearBrowsingHistory(binding.instagramWebView)
            Toast.makeText(this, getString(R.string.history_cleared_done), Toast.LENGTH_SHORT).show()
        }
    }

    override fun onClearCache() {
        runOnUiThread {
            webViewManager.clearWebViewCache(binding.instagramWebView)
            Toast.makeText(this, getString(R.string.cache_cleared_done), Toast.LENGTH_SHORT).show()
        }
    }

    override fun onClearWebsiteData() {
        runOnUiThread {
            webViewManager.clearWebsiteData(binding.instagramWebView) {
                runOnUiThread {
                    lastLoadedInstagramUrl = null
                    Toast.makeText(
                        this,
                        getString(R.string.clear_data_done),
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
        }
    }

    /**
     * Immediately switches away from any private view straight back to the locked
     * public Formula Sheet page (never lingering on the unlocked private hub).
     *
     * When called from Recents / background transitions, pass clearSecureFlag = false
     * so FLAG_SECURE remains active for the Android Recent Apps thumbnail snapshot.
     */
    private fun returnToFormulaSheet(clearSecureFlag: Boolean = true) {
        val wasInPrivateArea = showingInstagram || isPrivateViewActive
        showingInstagram = false
        isPrivateViewActive = false

        if (clearSecureFlag) {
            window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
        } else if (wasInPrivateArea) {
            window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        }

        binding.instagramWebView.stopLoading()
        webViewManager.flushCookies()
        // Clear internal WebView navigation history and form data while preserving cookies/login
        webViewManager.clearBrowsingHistory(binding.instagramWebView)

        binding.browserProgress.visibility = View.GONE
        binding.errorContainer.visibility = View.GONE
        binding.loadingOverlay.visibility = View.GONE
        binding.instagramTouchContainer.visibility = View.GONE
        binding.browserToolbar.visibility = View.GONE
        binding.formulaWebView.visibility = View.VISIBLE

        // Tell the Formula Sheet web app to lock and show the public Formula Sheet immediately
        binding.formulaWebView.evaluateJavascript(
            "if (typeof window.__phantomResetView === 'function') { window.__phantomResetView(); }",
            null
        )
    }

    private fun exitBrowserExperience() {
        returnToFormulaSheet(clearSecureFlag = true)
    }

    private fun showPrivacySessionDialog() {
        val options = arrayOf(
            getString(R.string.privacy_option_history),
            getString(R.string.privacy_option_cache),
            getString(R.string.privacy_option_website_data)
        )
        AlertDialog.Builder(this)
            .setTitle(R.string.privacy_session_title)
            .setItems(options) { _, which ->
                when (which) {
                    0 -> confirmClearHistory()
                    1 -> confirmClearCache()
                    2 -> confirmClearWebsiteData()
                }
            }
            .setNegativeButton(android.R.string.cancel, null)
            .show()
    }

    private fun confirmClearHistory() {
        AlertDialog.Builder(this)
            .setTitle(R.string.clear_history_dialog_title)
            .setMessage(R.string.clear_history_dialog_message)
            .setNegativeButton(android.R.string.cancel, null)
            .setPositiveButton(R.string.clear_data_confirm) { _, _ ->
                onClearHistory()
            }
            .show()
    }

    private fun confirmClearCache() {
        AlertDialog.Builder(this)
            .setTitle(R.string.clear_cache_dialog_title)
            .setMessage(R.string.clear_cache_dialog_message)
            .setNegativeButton(android.R.string.cancel, null)
            .setPositiveButton(R.string.clear_data_confirm) { _, _ ->
                onClearCache()
            }
            .show()
    }

    private fun confirmClearWebsiteData() {
        AlertDialog.Builder(this)
            .setTitle(R.string.clear_data_dialog_title)
            .setMessage(R.string.clear_data_dialog_message)
            .setNegativeButton(android.R.string.cancel, null)
            .setPositiveButton(R.string.clear_data_confirm) { _, _ ->
                onClearWebsiteData()
            }
            .show()
    }

    private fun showError(message: String) {
        binding.loadingOverlay.visibility = View.GONE
        binding.errorMessage.text = message
        binding.errorContainer.visibility = View.VISIBLE
    }

    override fun onUserLeaveHint() {
        super.onUserLeaveHint()
        if (!isChangingConfigurations && !launchingInternalActivity && (showingInstagram || isPrivateViewActive)) {
            returnToFormulaSheet(clearSecureFlag = false)
        }
    }

    override fun onResume() {
        super.onResume()
        launchingInternalActivity = false
        binding.formulaWebView.onResume()
        binding.instagramWebView.onResume()

        if (GestureSettingsActivity.leftAppFromSettings) {
            GestureSettingsActivity.leftAppFromSettings = false
            returnToFormulaSheet(clearSecureFlag = false)
        }

        if (!showingInstagram && !isPrivateViewActive) {
            // Delay clearing FLAG_SECURE briefly until the Formula Sheet frame has drawn cleanly
            binding.formulaWebView.postDelayed({
                if (!showingInstagram && !isPrivateViewActive) {
                    window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
                }
            }, 120L)
        }
    }

    override fun onPause() {
        if (!isChangingConfigurations && !launchingInternalActivity && (showingInstagram || isPrivateViewActive)) {
            // Must run BEFORE formulaWebView.onPause() so the JS reset executes immediately
            returnToFormulaSheet(clearSecureFlag = false)
        }
        webViewManager.flushCookies()
        binding.instagramWebView.onPause()
        binding.formulaWebView.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        webViewManager.flushCookies()
        webViewManager.destroySafely(binding.instagramWebView)
        webViewManager.destroySafely(binding.formulaWebView)
        super.onDestroy()
    }
}
