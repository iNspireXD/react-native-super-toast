package com.supertoast

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ArgbEvaluator
import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Rect
import android.graphics.Region
import android.os.Build
import android.graphics.drawable.GradientDrawable
import android.view.View
import android.view.animation.PathInterpolator
import android.widget.FrameLayout
import kotlin.math.min
import kotlin.math.roundToInt

/** Holds both layouts while the toast changes size, keeping text at its natural scale. */
internal class ToastContainer(context: Context) : FrameLayout(context) {
  private var restrictedTouches = false
  private var animator: ValueAnimator? = null
  private var surface: GradientDrawable? = null
  private var positionCards: ((Float) -> Unit)? = null

  fun finishResize() {
    animator?.end()
  }

  fun resize(old: NativeToastView, next: NativeToastView) {
    val shell = next.background as GradientDrawable
    val radius = shell.cornerRadius
    val fromRadius = min((old.background as GradientDrawable).cornerRadius, old.height / 2f)
    val colors = ArgbEvaluator()
    val sameTitle = old.config.title == next.config.title && old.config.variant == next.config.variant
    val clip = Rect()
    old.importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
    old.background = null
    next.background = null
    surface = shell

    fun align(card: View, left: Int, top: Int) {
      card.translationX = (left - card.left).toFloat()
      card.translationY = (top - card.top).toFloat()
      card.clipBounds = clip
    }

    positionCards = { f ->
      fun mix(a: Int, b: Int) = (a + (b - a) * f).roundToInt()
      val left = mix(old.left, next.left)
      val top = mix(old.top, next.top)
      val right = mix(old.right, next.right)
      val bottom = mix(old.bottom, next.bottom)
      shell.setBounds(left, top, right, bottom)
      shell.cornerRadius = fromRadius + (min(radius, next.height / 2f) - fromRadius) * f
      shell.setColor(colors.evaluate(f, old.config.style.backgroundColor, next.config.style.backgroundColor) as Int)
      clip.set(0, 0, right - left, bottom - top)
      align(old, left, top)
      align(next, left, top)
      // Avoid double lettering as the title changes its alignment.
      old.alpha = (1f - f * 3f).coerceAtLeast(0f)
      val start = if (sameTitle) 0.12f else 0.30f
      next.alpha = ((f - start) / (0.78f - start)).coerceIn(0f, 1f)
      invalidate()
    }

    animator = ValueAnimator.ofFloat(0f, 1f).apply {
      duration = next.config.motionMs.toLong()
      interpolator = PathInterpolator(0.22f, 0.75f, 0.24f, 1f)
      addUpdateListener { positionCards?.invoke(it.animatedFraction) }
      addListener(object : AnimatorListenerAdapter() {
        override fun onAnimationEnd(animation: Animator) {
          animator = null
          positionCards = null
          surface = null
          shell.cornerRadius = radius
          next.background = shell
          next.clipBounds = null
          removeView(old)
        }
      })
    }
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    super.onLayout(changed, left, top, right, bottom)
    if (Build.VERSION.SDK_INT >= 33) {
      val card = getChildAt(childCount - 1) as? NativeToastView
      if (card?.config?.expandable == true) {
        rootSurfaceControl?.setTouchableRegion(Region(card.left, card.top, card.right, card.bottom))
      } else if (restrictedTouches) {
        rootSurfaceControl?.setTouchableRegion(null)
      }
      restrictedTouches = card?.config?.expandable == true
    }
    // Window measurement may repeat before the first frame. Resolve bounds after each pass.
    animator?.let {
      if (!it.isStarted) it.start()
      positionCards?.invoke(it.animatedFraction)
    }
  }

  override fun dispatchDraw(canvas: Canvas) {
    surface?.draw(canvas)
    super.dispatchDraw(canvas)
  }
}
