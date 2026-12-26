package com.phantom.browser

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
        // Protect gesture settings screen from screenshots and Recent Apps previews
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        leftAppFromSettings = false
        binding = ActivityGestureSettingsBinding.inflate(layoutInflater)
        setContentView(binding.root)

        settings = GestureSettings(this)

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

    private fun syncControlsFromSettings() {
        binding.switchDoubleTap.isChecked = settings.doubleTapEnabled
        binding.switchTwoFingerSwipe.isChecked = settings.twoFingerSwipeEnabled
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

        binding.btnResetGestures.setOnClickListener {
            settings.resetToDefaults()
            syncControlsFromSettings()
            binding.tvDemoStatus.text = getString(R.string.gesture_demo_reset)
        }
    }

    override fun onBackPressed() {
        returnedViaBackButton = true
        super.onBackPressed()
    }

    override fun onUserLeaveHint() {
        super.onUserLeaveHint()
        if (!isChangingConfigurations && !returnedViaBackButton) {
            leftAppFromSettings = true
            finish()
        }
    }

    override fun onPause() {
        super.onPause()
        if (!isChangingConfigurations && !returnedViaBackButton && !isFinishing) {
            leftAppFromSettings = true
            finish()
        }
    }
}
