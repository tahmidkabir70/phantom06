package com.phantom.browser

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import com.phantom.browser.databinding.ActivityMainBinding
import org.json.JSONObject
import java.net.URLEncoder

/**
 * Primary PHANTOM Android Activity.
 *
 * Hosts two isolated WebView layers:
 * 1. Formula Sheet WebView (bundled offline in assets/www via WebViewAssetLoader)
 * 2. Isolated Browser WebView (Instagram & user-entered websites/searches, app-scoped storage)
 *
 * Zero-flash emergency return guarantee:
 * As soon as the isolated Browser layer opens, the Formula Sheet WebView underneath is
 * immediately locked and reset back to the Formula Sheet page. That way, any Double Tap,
 * Two-Finger Swipe, Return button, or Recents transition reveals the Formula Sheet in 0ms
 * with zero intermediate flash of the unlocked hub.
 */
class MainActivity : AppCompatActivity(), WebViewManager.BridgeListener {

    private lateinit var binding: ActivityMainBinding
    private lateinit var webViewManager: WebViewManager
    private lateinit var gestureSettings: GestureSettings
    private lateinit var gestureController: GestureController

    private var showingInstagram = false
    private var isPrivateViewActive = false
    private var launchingInternalActivity = false
    private var waitingForSystemPickerOrPermission = false
    private var formulaPreResetDone = true
    private var lastLoadedInstagramUrl: String? = null

    private var pendingPermissionRequest: PermissionRequest? = null
    private var pendingWebResources: Array<String> = emptyArray()
    private var pendingFilePathCallback: ValueCallback<Array<Uri>>? = null

    private val mediaPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        waitingForSystemPickerOrPermission = false
        val request = pendingPermissionRequest
        val requestedResources = pendingWebResources
        pendingPermissionRequest = null
        pendingWebResources = emptyArray()

        if (request == null) return@registerForActivityResult

        val grantedResources = requestedResources.filter { res ->
            when (res) {
                PermissionRequest.RESOURCE_AUDIO_CAPTURE ->
                    grants[Manifest.permission.RECORD_AUDIO] == true ||
                        hasPermission(Manifest.permission.RECORD_AUDIO)
                PermissionRequest.RESOURCE_VIDEO_CAPTURE ->
                    grants[Manifest.permission.CAMERA] == true ||
                        hasPermission(Manifest.permission.CAMERA)
                else -> false
            }
        }

        if (grantedResources.isNotEmpty()) {
            runCatching { request.grant(grantedResources.toTypedArray()) }
        } else {
            runCatching { request.deny() }
            Toast.makeText(this, getString(R.string.permission_denied_media), Toast.LENGTH_SHORT).show()
        }
    }

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        waitingForSystemPickerOrPermission = false
        val callback = pendingFilePathCallback
        pendingFilePathCallback = null
        if (callback == null) return@registerForActivityResult

        if (result.resultCode != Activity.RESULT_OK || result.data == null) {
            callback.onReceiveValue(null)
            return@registerForActivityResult
        }

        val data = result.data
        val uris = mutableListOf<Uri>()
        val clipData = data?.clipData
        if (clipData != null) {
            for (i in 0 until clipData.itemCount) {
                clipData.getItemAt(i).uri?.let { uris.add(it) }
            }
        } else {
            data?.data?.let { uris.add(it) }
        }

        callback.onReceiveValue(if (uris.isNotEmpty()) uris.toTypedArray() else null)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Android 13+: Hide Recent Apps preview without restricting in-app screenshots
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            setRecentsScreenshotEnabled(false)
        }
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
            isAdultFilterEnabled = { gestureSettings.adultFilterEnabled },
            onProgressChanged = { progress ->
                binding.browserProgress.progress = progress
                binding.browserProgress.visibility = if (progress in 1..99) View.VISIBLE else View.GONE
            },
            onPageFinished = {
                binding.loadingOverlay.visibility = View.GONE
                binding.errorContainer.visibility = View.GONE
            },
            onUrlChanged = { title, url ->
                if (showingInstagram) {
                    if (!binding.etAddressBar.hasFocus()) {
                        binding.etAddressBar.setText(url)
                    }
                    if (!gestureSettings.adultFilterEnabled || !ContentSafetyFilter.isAdultUrl(url)) {
                        recordRecentTabInWebApp(title, url)
                    }
                }
            },
            onPermissionRequest = { request ->
                handleWebViewPermissionRequest(request)
            },
            onShowFileChooser = { callback, params ->
                handleShowFileChooser(callback, params)
            },
            onBlockedNavigation = { message ->
                Toast.makeText(this, message, Toast.LENGTH_SHORT).show()
            },
            onError = { message ->
                showError(message)
            }
        )
    }

    private fun hasPermission(permission: String): Boolean {
        return ContextCompat.checkSelfPermission(this, permission) ==
            PackageManager.PERMISSION_GRANTED
    }

    private fun handleWebViewPermissionRequest(request: PermissionRequest) {
        runOnUiThread {
            val isHttps = request.origin?.scheme.equals("https", ignoreCase = true)
            if (!isHttps) {
                runCatching { request.deny() }
                return@runOnUiThread
            }

            val allowedWebResources = request.resources.filter { res ->
                res == PermissionRequest.RESOURCE_AUDIO_CAPTURE ||
                    res == PermissionRequest.RESOURCE_VIDEO_CAPTURE
            }
            if (allowedWebResources.isEmpty()) {
                runCatching { request.deny() }
                return@runOnUiThread
            }

            val missingAndroidPermissions = mutableListOf<String>()
            if (allowedWebResources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE) &&
                !hasPermission(Manifest.permission.RECORD_AUDIO)
            ) {
                missingAndroidPermissions.add(Manifest.permission.RECORD_AUDIO)
            }
            if (allowedWebResources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE) &&
                !hasPermission(Manifest.permission.CAMERA)
            ) {
                missingAndroidPermissions.add(Manifest.permission.CAMERA)
            }

            if (missingAndroidPermissions.isEmpty()) {
                runCatching { request.grant(allowedWebResources.toTypedArray()) }
            } else {
                pendingPermissionRequest?.let { runCatching { it.deny() } }
                pendingPermissionRequest = request
                pendingWebResources = allowedWebResources.toTypedArray()
                waitingForSystemPickerOrPermission = true
                mediaPermissionLauncher.launch(missingAndroidPermissions.toTypedArray())
            }
        }
    }

    private fun handleShowFileChooser(
        callback: ValueCallback<Array<Uri>>,
        params: WebChromeClient.FileChooserParams?
    ): Boolean {
        pendingFilePathCallback?.onReceiveValue(null)
        pendingFilePathCallback = callback

        val acceptTypes = params?.acceptTypes?.filter { it.isNotBlank() }.orEmpty()
        val allowMultiple = params?.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE

        val chooserIntent = runCatching {
            val baseIntent = params?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = if (acceptTypes.size == 1) acceptTypes.first() else "*/*"
                if (acceptTypes.size > 1) {
                    putExtra(Intent.EXTRA_MIME_TYPES, acceptTypes.toTypedArray())
                }
            }
            if (allowMultiple) {
                baseIntent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
            }
            Intent.createChooser(baseIntent, getString(R.string.file_picker_title))
        }.getOrNull()

        if (chooserIntent == null) {
            pendingFilePathCallback?.onReceiveValue(null)
            pendingFilePathCallback = null
            Toast.makeText(this, getString(R.string.file_picker_unavailable), Toast.LENGTH_SHORT).show()
            return false
        }

        return runCatching {
            waitingForSystemPickerOrPermission = true
            fileChooserLauncher.launch(chooserIntent)
            true
        }.getOrElse {
            waitingForSystemPickerOrPermission = false
            pendingFilePathCallback?.onReceiveValue(null)
            pendingFilePathCallback = null
            Toast.makeText(this, getString(R.string.file_picker_unavailable), Toast.LENGTH_SHORT).show()
            false
        }
    }

    private fun setupControls() {
        binding.btnReturnFormulas.setOnClickListener {
            returnToFormulaSheet(clearSecureFlag = true)
        }

        binding.btnBackPage.setOnClickListener {
            if (showingInstagram && binding.instagramWebView.canGoBack()) {
                binding.instagramWebView.goBack()
            } else {
                returnToFormulaSheet(clearSecureFlag = true)
            }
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

        binding.btnGo.setOnClickListener {
            navigateFromAddressBar()
        }

        binding.etAddressBar.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_GO || actionId == EditorInfo.IME_ACTION_DONE) {
                navigateFromAddressBar()
                true
            } else {
                false
            }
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

    private fun navigateFromAddressBar() {
        val raw = binding.etAddressBar.text?.toString()?.trim().orEmpty()
        if (raw.isEmpty()) return

        hideKeyboard()
        binding.etAddressBar.clearFocus()

        if (gestureSettings.adultFilterEnabled && ContentSafetyFilter.isAdultText(raw)) {
            Toast.makeText(this, getString(R.string.adult_content_blocked), Toast.LENGTH_SHORT).show()
            return
        }

        val resolved = resolveSearchOrUrl(raw)
        if (!webViewManager.isSafeHttpsUrl(resolved)) {
            Toast.makeText(this, getString(R.string.invalid_url_message), Toast.LENGTH_SHORT).show()
            return
        }

        if (gestureSettings.adultFilterEnabled && ContentSafetyFilter.isAdultUrl(resolved)) {
            Toast.makeText(this, getString(R.string.adult_content_blocked), Toast.LENGTH_SHORT).show()
            return
        }

        val targetUrl = if (gestureSettings.adultFilterEnabled) {
            ContentSafetyFilter.enforceSafeSearch(resolved)
        } else {
            resolved
        }

        binding.errorContainer.visibility = View.GONE
        binding.loadingOverlay.visibility = View.GONE
        binding.etAddressBar.setText(targetUrl)
        lastLoadedInstagramUrl = targetUrl
        recordRecentTabInWebApp(raw, targetUrl)
        binding.instagramWebView.loadUrl(targetUrl)
    }

    private fun resolveSearchOrUrl(input: String): String {
        val lower = input.lowercase()
        if (lower.startsWith("https://")) return input
        if (lower.startsWith("http://")) return "https://" + input.substring(7)

        val looksLikeDomain = !input.contains(" ") && input.contains(".") && !input.startsWith(".") && !input.endsWith(".")
        if (looksLikeDomain) {
            return "https://$input"
        }

        val encoded = URLEncoder.encode(input, "UTF-8")
        val safeParam = if (gestureSettings.adultFilterEnabled) "&kp=1" else ""
        return "https://duckduckgo.com/?q=$encoded$safeParam"
    }

    private fun recordRecentTabInWebApp(title: String, url: String) {
        if (!webViewManager.isSafeHttpsUrl(url)) return
        val safeTitle = JSONObject.quote(title.trim().take(80))
        val safeUrl = JSONObject.quote(url.trim())
        binding.formulaWebView.evaluateJavascript(
            "if (typeof window.__phantomRecordRecentTab === 'function') { window.__phantomRecordRecentTab($safeTitle, $safeUrl); }",
            null
        )
    }

    private fun applySecureFlag(forceSecureForTransition: Boolean = false) {
        val shouldBlock = forceSecureForTransition ||
            ((showingInstagram || isPrivateViewActive) && !gestureSettings.allowScreenshots)
        if (shouldBlock) {
            window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        } else {
            window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
        }
    }

    private fun hideKeyboard() {
        val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
        imm?.hideSoftInputFromWindow(binding.etAddressBar.windowToken, 0)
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

    private fun resetFormulaWebViewToSheet(onComplete: (() -> Unit)? = null) {
        binding.formulaWebView.evaluateJavascript(
            "if (typeof window.__phantomResetView === 'function') { window.__phantomResetView(); }"
        ) {
            formulaPreResetDone = true
            onComplete?.invoke()
        }
    }

    override fun onOpenInstagram(url: String) {
        runOnUiThread {
            if (!webViewManager.isSafeHttpsUrl(url)) {
                Toast.makeText(this, getString(R.string.invalid_url_message), Toast.LENGTH_SHORT).show()
                return@runOnUiThread
            }
            if (gestureSettings.adultFilterEnabled && ContentSafetyFilter.isAdultUrl(url)) {
                Toast.makeText(this, getString(R.string.adult_content_blocked), Toast.LENGTH_SHORT).show()
                return@runOnUiThread
            }
            val finalUrl = if (gestureSettings.adultFilterEnabled) {
                ContentSafetyFilter.enforceSafeSearch(url)
            } else {
                url
            }

            showingInstagram = true
            isPrivateViewActive = true
            formulaPreResetDone = false
            applySecureFlag()
            binding.errorContainer.visibility = View.GONE
            binding.formulaWebView.visibility = View.GONE
            binding.instagramTouchContainer.visibility = View.VISIBLE
            binding.browserToolbar.visibility = View.VISIBLE
            binding.etAddressBar.setText(finalUrl)

            // Pre-reset formulaWebView RIGHT NOW while browser covers the screen,
            // so emergency Double Tap / Swipe / Recents shows Formula Sheet with ZERO flash!
            resetFormulaWebViewToSheet()

            if (lastLoadedInstagramUrl == null || lastLoadedInstagramUrl != finalUrl) {
                lastLoadedInstagramUrl = finalUrl
                binding.loadingOverlay.visibility = View.VISIBLE
                binding.instagramWebView.loadUrl(finalUrl)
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
                formulaPreResetDone = false
            } else {
                formulaPreResetDone = true
            }
            applySecureFlag()
        }
    }

    override fun onSetAllowScreenshots(allow: Boolean) {
        runOnUiThread {
            gestureSettings.allowScreenshots = allow
            applySecureFlag()
        }
    }

    override fun onSetAdultFilterEnabled(enabled: Boolean) {
        runOnUiThread {
            gestureSettings.adultFilterEnabled = enabled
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
                    binding.etAddressBar.setText("")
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
     * public Formula Sheet page with ZERO flash of the unlocked private hub.
     *
     * When called from Recents / background transitions, pass clearSecureFlag = false
     * so FLAG_SECURE remains active for the Android Recent Apps thumbnail snapshot.
     */
    private fun returnToFormulaSheet(clearSecureFlag: Boolean = true) {
        val wasInPrivateArea = showingInstagram || isPrivateViewActive
        val alreadyPreReset = formulaPreResetDone && showingInstagram

        showingInstagram = false
        isPrivateViewActive = false
        hideKeyboard()
        binding.etAddressBar.clearFocus()
        binding.etAddressBar.setText("")

        if (clearSecureFlag) {
            applySecureFlag(forceSecureForTransition = false)
        } else {
            applySecureFlag(forceSecureForTransition = true)
        }

        binding.instagramWebView.stopLoading()
        webViewManager.flushCookies()
        // Clear internal WebView navigation history and form data while preserving cookies/login
        webViewManager.clearBrowsingHistory(binding.instagramWebView)

        binding.browserProgress.visibility = View.GONE
        binding.errorContainer.visibility = View.GONE
        binding.instagramTouchContainer.visibility = View.GONE
        binding.browserToolbar.visibility = View.GONE

        if (alreadyPreReset) {
            // Instant 0ms reveal — Formula Sheet is already rendered underneath!
            binding.loadingOverlay.visibility = View.GONE
            binding.formulaWebView.visibility = View.VISIBLE
            resetFormulaWebViewToSheet()
        } else {
            // Cover briefly until JS resets the unlocked hub so no stale frame flashes
            binding.loadingOverlay.visibility = View.VISIBLE
            binding.formulaWebView.visibility = View.INVISIBLE
            resetFormulaWebViewToSheet {
                binding.formulaWebView.postDelayed({
                    if (!showingInstagram && !isPrivateViewActive) {
                        binding.formulaWebView.visibility = View.VISIBLE
                        binding.loadingOverlay.visibility = View.GONE
                    }
                }, 45L)
            }
        }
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

    private fun enterRecentsPrivacyState() {
        // Auto-turn FLAG_SECURE ON and cover entire screen with solid black veil
        applySecureFlag(forceSecureForTransition = true)
        binding.recentsPrivacyVeil.visibility = View.VISIBLE
        if (showingInstagram || isPrivateViewActive) {
            // Must run BEFORE formulaWebView.onPause() so the JS reset executes immediately
            returnToFormulaSheet(clearSecureFlag = false)
        }
    }

    override fun onUserLeaveHint() {
        super.onUserLeaveHint()
        if (!isChangingConfigurations &&
            !launchingInternalActivity &&
            !waitingForSystemPickerOrPermission
        ) {
            enterRecentsPrivacyState()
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

        // Briefly keep veil & FLAG_SECURE while Formula Sheet draws cleanly,
        // then lift veil and auto-restore FLAG_SECURE OFF (when allowScreenshots is true)
        binding.formulaWebView.postDelayed({
            if (!isFinishing && !isDestroyed) {
                binding.recentsPrivacyVeil.visibility = View.GONE
                applySecureFlag(forceSecureForTransition = false)
            }
        }, 120L)
    }

    override fun onPause() {
        if (!isChangingConfigurations &&
            !launchingInternalActivity &&
            !waitingForSystemPickerOrPermission
        ) {
            enterRecentsPrivacyState()
        }
        webViewManager.flushCookies()
        binding.instagramWebView.onPause()
        binding.formulaWebView.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        pendingPermissionRequest?.let { runCatching { it.deny() } }
        pendingPermissionRequest = null
        pendingFilePathCallback?.onReceiveValue(null)
        pendingFilePathCallback = null
        webViewManager.flushCookies()
        webViewManager.destroySafely(binding.instagramWebView)
        webViewManager.destroySafely(binding.formulaWebView)
        super.onDestroy()
    }
}
