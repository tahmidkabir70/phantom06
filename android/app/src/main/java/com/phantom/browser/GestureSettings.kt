package com.phantom.browser

import android.content.Context
import android.content.SharedPreferences

/**
 * Local preference store for PHANTOM native gesture navigation.
 * Uses app-scoped SharedPreferences — never stores credentials or session tokens.
 */
class GestureSettings(context: Context) {

    private val prefs: SharedPreferences =
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    var doubleTapEnabled: Boolean
        get() = prefs.getBoolean(KEY_DOUBLE_TAP_ENABLED, DEFAULT_DOUBLE_TAP_ENABLED)
        set(value) = prefs.edit().putBoolean(KEY_DOUBLE_TAP_ENABLED, value).apply()

    var twoFingerSwipeEnabled: Boolean
        get() = prefs.getBoolean(KEY_TWO_FINGER_SWIPE_ENABLED, DEFAULT_TWO_FINGER_SWIPE_ENABLED)
        set(value) = prefs.edit().putBoolean(KEY_TWO_FINGER_SWIPE_ENABLED, value).apply()

    var doubleTapTimeoutMs: Long
        get() = prefs.getLong(KEY_DOUBLE_TAP_TIMEOUT_MS, DEFAULT_DOUBLE_TAP_TIMEOUT_MS)
        set(value) = prefs.edit().putLong(KEY_DOUBLE_TAP_TIMEOUT_MS, value.coerceIn(180L, 420L)).apply()

    var swipeMinDistancePx: Float
        get() = prefs.getFloat(KEY_SWIPE_MIN_DISTANCE_PX, DEFAULT_SWIPE_MIN_DISTANCE_PX)
        set(value) = prefs.edit().putFloat(KEY_SWIPE_MIN_DISTANCE_PX, value.coerceIn(120f, 520f)).apply()

    var allowScreenshots: Boolean
        get() = prefs.getBoolean(KEY_ALLOW_SCREENSHOTS, DEFAULT_ALLOW_SCREENSHOTS)
        set(value) = prefs.edit().putBoolean(KEY_ALLOW_SCREENSHOTS, value).apply()

    var adultFilterEnabled: Boolean
        get() = prefs.getBoolean(KEY_ADULT_FILTER_ENABLED, DEFAULT_ADULT_FILTER_ENABLED)
        set(value) = prefs.edit().putBoolean(KEY_ADULT_FILTER_ENABLED, value).apply()

    fun resetToDefaults() {
        prefs.edit()
            .putBoolean(KEY_DOUBLE_TAP_ENABLED, DEFAULT_DOUBLE_TAP_ENABLED)
            .putBoolean(KEY_TWO_FINGER_SWIPE_ENABLED, DEFAULT_TWO_FINGER_SWIPE_ENABLED)
            .putLong(KEY_DOUBLE_TAP_TIMEOUT_MS, DEFAULT_DOUBLE_TAP_TIMEOUT_MS)
            .putFloat(KEY_SWIPE_MIN_DISTANCE_PX, DEFAULT_SWIPE_MIN_DISTANCE_PX)
            .putBoolean(KEY_ALLOW_SCREENSHOTS, DEFAULT_ALLOW_SCREENSHOTS)
            .putBoolean(KEY_ADULT_FILTER_ENABLED, DEFAULT_ADULT_FILTER_ENABLED)
            .apply()
    }

    companion object {
        private const val PREFS_NAME = "phantom_gesture_settings"
        private const val KEY_DOUBLE_TAP_ENABLED = "double_tap_enabled"
        private const val KEY_TWO_FINGER_SWIPE_ENABLED = "two_finger_swipe_enabled"
        private const val KEY_DOUBLE_TAP_TIMEOUT_MS = "double_tap_timeout_ms"
        private const val KEY_SWIPE_MIN_DISTANCE_PX = "swipe_min_distance_px"
        private const val KEY_ALLOW_SCREENSHOTS = "allow_screenshots"
        private const val KEY_ADULT_FILTER_ENABLED = "adult_filter_enabled"

        const val DEFAULT_DOUBLE_TAP_ENABLED = true
        const val DEFAULT_TWO_FINGER_SWIPE_ENABLED = true
        const val DEFAULT_DOUBLE_TAP_TIMEOUT_MS = 280L
        const val DEFAULT_SWIPE_MIN_DISTANCE_PX = 220f
        const val DEFAULT_ALLOW_SCREENSHOTS = true
        const val DEFAULT_ADULT_FILTER_ENABLED = true
    }
}
