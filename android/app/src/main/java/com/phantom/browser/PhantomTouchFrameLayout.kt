package com.phantom.browser

import android.content.Context
import android.util.AttributeSet
import android.view.MotionEvent
import android.widget.FrameLayout

/**
 * Container wrapping the Instagram WebView that forwards touch events to
 * GestureController before normal WebView handling, without consuming
 * legitimate scrolling or single-tap interactions.
 */
class PhantomTouchFrameLayout @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
    defStyleAttr: Int = 0
) : FrameLayout(context, attrs, defStyleAttr) {

    var gestureController: GestureController? = null

    override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
        gestureController?.observeTouchEvent(ev, height)
        return super.dispatchTouchEvent(ev)
    }
}
