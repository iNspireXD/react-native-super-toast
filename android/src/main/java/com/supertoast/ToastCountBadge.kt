package com.supertoast

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.util.TypedValue
import android.view.Gravity
import android.view.animation.OvershootInterpolator
import android.widget.FrameLayout
import android.widget.TextView
import kotlin.math.roundToInt

/** Roll the previous count out and the new count in without moving the toast. */
@SuppressLint("ViewConstructor")
internal class ToastCountBadge(context: Context, private val config: ToastConfig) : FrameLayout(context) {
  private val density = resources.displayMetrics.density
  private val outgoing = label()
  private val incoming = label()
  private var animator: ValueAnimator? = null
  private val spring = OvershootInterpolator(1.6f)

  init {
    minimumHeight = (20 * density).roundToInt()
    minimumWidth = (34 * density).roundToInt()
    importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
    background = GradientDrawable().apply {
      cornerRadius = 100 * density
      setColor((config.iconColor and 0x00ffffff) or 0x29000000)
    }
    clipToOutline = true
  }

  private fun label() = TextView(context).apply {
    setTextColor(config.titleStyle.color)
    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
    typeface = Typeface.DEFAULT_BOLD
    fontFeatureSettings = "tnum"
    includeFontPadding = false
    val inset = (7 * density).roundToInt()
    setPadding(inset, 0, inset, 0)
    this@ToastCountBadge.addView(this, LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT, Gravity.CENTER))
  }

  fun showCount(count: Int) {
    animator?.end()
    val first = incoming.text.isEmpty()
    outgoing.text = incoming.text
    incoming.text = "×$count"
    contentDescription = incoming.text
    outgoing.alpha = 0f
    if (!isAttachedToWindow || config.motionMs <= 0 || config.enterMotion == "none" ||
      (Build.VERSION.SDK_INT >= 26 && !ValueAnimator.areAnimatorsEnabled())
    ) return

    animator = ValueAnimator.ofFloat(0f, 1f).apply {
      duration = minOf(280L, config.motionMs.toLong())
      interpolator = android.view.animation.LinearInterpolator()
      addUpdateListener {
        val t = it.animatedFraction
        val slide = (t * 1.6f).coerceAtMost(1f)
        val distance = 10 * density
        outgoing.alpha = 1f - slide
        outgoing.translationY = -distance * slide
        incoming.alpha = slide
        incoming.translationY = distance * (1f - slide)
        val scale = if (first) 0.66f else 0.88f
        scaleX = scale + (1f - scale) * spring.getInterpolation(t)
        scaleY = scaleX
      }
      start()
    }
  }

  override fun onDetachedFromWindow() {
    animator?.end()
    super.onDetachedFromWindow()
  }
}
