package com.phantom.browser

import android.os.Build
import android.os.Bundle
import android.view.ViewConfiguration
import android.view.WindowManager
import androidx.appcompat.app.AppCompatActivity
import com.phantom.browser.databinding.ActivityGestureSettingsBinding

/**
 * Native Android Gesture Settings screen.
 * Allows enabling/disabling Double Tap and Two-Finger Swipe, explains the
 * Instagram double-tap Like interaction conflict, resets defaults, and
 * provides an interactive touch demonstration surface.
 */
class GestureSettingsActivity : AppCompatActivity() {

    companion object {
        @Volatile
        var leftAppFromSettings: Boolean = false
    }

    private lateinit var binding: ActivityGestureSettingsBinding
    private lateinit var settings: GestureSettings
    private lateinit var demoController: GestureController
    private var returnedViaBackButton = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            setRecentsScreenshotEnabled(false)
        }
        settings = GestureSettings(this)
        applySecureFlag()
        leftAppFromSettings = false
        binding = ActivityGestureSettingsBinding.inflate(layoutInflater)
        setContentView(binding.root)

        demoController = GestureController(
            settings = settings,
            touchSlop = ViewConfiguration.get(this).scaledTouchSlop,
            onReturnToFormulas = {
                runOnUiThread {
                    binding.tvDemoStatus.text = getString(R.string.gesture_demo_triggered)
                }
            }
        )

        binding.demoTouchContainer.gestureController = demoController

        syncControlsFromSettings()
        setupListeners()
    }

    private fun applySecureFlag() {
        if (settings.allowScreenshots) {
            window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
        } else {
            window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        }
    }

    private fun syncControlsFromSettings() {
        binding.switchDoubleTap.isChecked = settings.doubleTapEnabled
        binding.switchTwoFingerSwipe.isChecked = settings.twoFingerSwipeEnabled
        binding.switchAllowScreenshots.isChecked = settings.allowScreenshots
        binding.switchAdultFilter.isChecked = settings.adultFilterEnabled
    }

    private fun setupListeners() {
        binding.btnBack.setOnClickListener {
            returnedViaBackButton = true
            finish()
        }

        binding.switchDoubleTap.setOnCheckedChangeListener { _, isChecked ->
            settings.doubleTapEnabled = isChecked
        }

        binding.switchTwoFingerSwipe.setOnCheckedChangeListener { _, isChecked ->
            settings.twoFingerSwipeEnabled = isChecked
        }

        binding.switchAllowScreenshots.setOnCheckedChangeListener { _, isChecked ->
            settings.allowScreenshots = isChecked
            applySecureFlag()
        }

        binding.switchAdultFilter.setOnCheckedChangeListener { _, isChecked ->
            settings.adultFilterEnabled = isChecked
        }

        binding.btnResetGestures.setOnClickListener {
            settings.resetToDefaults()
            syncControlsFromSettings()
            applySecureFlag()
            binding.tvDemoStatus.text = getString(R.string.gesture_demo_reset)
        }
    }

    override fun onBackPressed() {
        returnedViaBackButton = true
        super.onBackPressed()
    }

    override fun onResume() {
        super.onResume()
        applySecureFlag()
    }

    override fun onUserLeaveHint() {
        super.onUserLeaveHint()
        if (!isChangingConfigurations && !returnedViaBackButton) {
            window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
            leftAppFromSettings = true
            finish()
        }
    }

    override fun onPause() {
        if (!isChangingConfigurations && !returnedViaBackButton && !isFinishing) {
            window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
            leftAppFromSettings = true
            finish()
        }
        super.onPause()
    }
}
