package com.phantom.browser

import android.os.SystemClock
import android.view.MotionEvent
import android.view.ViewConfiguration
import kotlin.math.hypot

/**
 * Native Android touch-event coordinator for PHANTOM custom navigation gestures.
 *
 * Operates strictly in native Kotlin above the WebView surface without injecting
 * JavaScript into Instagram. Normal scrolling and single-tap interactions pass
 * through untouched unless a configured shortcut triggers.
 *
 * Navigation gestures:
 * 1. Double Tap to Return — respects configurable timing/movement thresholds,
 *    ignores long presses and scrolling drags. Note: may conflict with Instagram's
 *    native double-tap Like interaction when enabled.
 * 2. Two-Finger Top-to-Bottom Swipe — requires exactly two active pointers
 *    originating in the upper 60% of the view moving downward together.
 */
class GestureController(
    private val settings: GestureSettings,
    private val touchSlop: Int,
    private val onReturnToFormulas: () -> Unit
) {

    // Double-tap tracking state
    private var firstDownTimeMs: Long = 0L
    private var firstDownX: Float = 0f
    private var firstDownY: Float = 0f
    private var currentDownMoved: Boolean = false
    private var lastTapUpTimeMs: Long = 0L
    private var lastTapUpX: Float = 0f
    private var lastTapUpY: Float = 0f

    // Two-finger swipe tracking state
    private var twoFingerActive: Boolean = false
    private var pointerId0: Int = MotionEvent.INVALID_POINTER_ID
    private var pointerId1: Int = MotionEvent.INVALID_POINTER_ID
    private var startY0: Float = 0f
    private var startY1: Float = 0f
    private var startX0: Float = 0f
    private var startX1: Float = 0f
    private var gestureTriggeredForSequence: Boolean = false

    // Debounce to prevent duplicate returns from a single sequence
    private var lastNavigationTimeMs: Long = 0L
    private val navigationCooldownMs: Long = 650L
    private val longPressTimeoutMs: Long = ViewConfiguration.getLongPressTimeout().toLong()

    /**
     * Call from dispatchTouchEvent on the parent container wrapping the WebView.
     * Never blocks normal scrolling or single taps.
     */
    fun observeTouchEvent(event: MotionEvent, viewHeight: Int) {
        val now = SystemClock.uptimeMillis()

        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                gestureTriggeredForSequence = false
                resetTwoFingerState()
                firstDownTimeMs = now
                firstDownX = event.x
                firstDownY = event.y
                currentDownMoved = false
            }

            MotionEvent.ACTION_POINTER_DOWN -> {
                // Cancel single-tap tracking once a second finger touches down
                currentDownMoved = true
                lastTapUpTimeMs = 0L

                if (event.pointerCount == 2 && settings.twoFingerSwipeEnabled && !gestureTriggeredForSequence) {
                    val y0 = event.getY(0)
                    val y1 = event.getY(1)
                    val upperThreshold = if (viewHeight > 0) viewHeight * 0.65f else Float.MAX_VALUE

                    // Require both fingers to begin in the upper portion of the WebView
                    if (y0 <= upperThreshold && y1 <= upperThreshold) {
                        twoFingerActive = true
                        pointerId0 = event.getPointerId(0)
                        pointerId1 = event.getPointerId(1)
                        startX0 = event.getX(0)
                        startY0 = y0
                        startX1 = event.getX(1)
                        startY1 = y1
                    } else {
                        resetTwoFingerState()
                    }
                } else if (event.pointerCount > 2) {
                    // Reject 3+ finger sequences
                    resetTwoFingerState()
                }
            }

            MotionEvent.ACTION_MOVE -> {
                if (event.pointerCount == 1) {
                    val movedDist = hypot(event.x - firstDownX, event.y - firstDownY)
                    if (movedDist > touchSlop) {
                        currentDownMoved = true
                    }
                } else if (
                    twoFingerActive &&
                    event.pointerCount == 2 &&
                    !gestureTriggeredForSequence &&
                    settings.twoFingerSwipeEnabled
                ) {
                    val idx0 = event.findPointerIndex(pointerId0)
                    val idx1 = event.findPointerIndex(pointerId1)

                    if (idx0 == -1 || idx1 == -1) {
                        resetTwoFingerState()
                        return
                    }

                    val dy0 = event.getY(idx0) - startY0
                    val dy1 = event.getY(idx1) - startY1
                    val dx0 = kotlin.math.abs(event.getX(idx0) - startX0)
                    val dx1 = kotlin.math.abs(event.getX(idx1) - startX1)

                    // Both fingers must move clearly downward (not opposite pinch directions)
                    val bothMovingDown = dy0 > touchSlop && dy1 > touchSlop
                    val avgDownwardDelta = (dy0 + dy1) / 2f
                    val mostlyVertical = avgDownwardDelta > (dx0 + dx1) * 0.75f

                    if (bothMovingDown && mostlyVertical && avgDownwardDelta >= settings.swipeMinDistancePx) {
                        triggerReturn(now)
                        gestureTriggeredForSequence = true
                        resetTwoFingerState()
                    }
                }
            }

            MotionEvent.ACTION_POINTER_UP -> {
                // Any pointer lifted ends the two-finger swipe sequence cleanly
                resetTwoFingerState()
            }

            MotionEvent.ACTION_UP -> {
                if (
                    settings.doubleTapEnabled &&
                    !gestureTriggeredForSequence &&
                    !currentDownMoved &&
                    event.pointerCount == 1
                ) {
                    val pressDuration = now - firstDownTimeMs
                    val isLongPress = pressDuration >= longPressTimeoutMs

                    if (!isLongPress) {
                        val tapInterval = now - lastTapUpTimeMs
                        val tapDistance = hypot(event.x - lastTapUpX, event.y - lastTapUpY)
                        val maxDoubleTapSlop = touchSlop * 4.5f

                        if (
                            lastTapUpTimeMs > 0L &&
                            tapInterval <= settings.doubleTapTimeoutMs &&
                            tapDistance <= maxDoubleTapSlop
                        ) {
                            lastTapUpTimeMs = 0L
                            gestureTriggeredForSequence = true
                            triggerReturn(now)
                        } else {
                            lastTapUpTimeMs = now
                            lastTapUpX = event.x
                            lastTapUpY = event.y
                        }
                    } else {
                        lastTapUpTimeMs = 0L
                    }
                }
                resetTwoFingerState()
            }

            MotionEvent.ACTION_CANCEL -> {
                resetTwoFingerState()
                currentDownMoved = false
                gestureTriggeredForSequence = false
                lastTapUpTimeMs = 0L
            }
        }
    }

    private fun triggerReturn(now: Long) {
        if (now - lastNavigationTimeMs < navigationCooldownMs) return
        lastNavigationTimeMs = now
        onReturnToFormulas()
    }

    private fun resetTwoFingerState() {
        twoFingerActive = false
        pointerId0 = MotionEvent.INVALID_POINTER_ID
        pointerId1 = MotionEvent.INVALID_POINTER_ID
    }
}
