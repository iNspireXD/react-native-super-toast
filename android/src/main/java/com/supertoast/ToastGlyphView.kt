package com.supertoast

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PathMeasure
import android.os.Build
import android.view.View
import android.view.animation.LinearInterpolator
import kotlin.math.min

/**
 * Draws the built-in state and close icons: Lucide geometry on a 24-unit grid
 * with a 2-unit round stroke. Keep in sync with ios/SuperToastGlyphView.m.
 */
@SuppressLint("ViewConstructor")
internal class ToastGlyphView(
  context: Context,
  private val glyph: String,
  color: Int,
  private var entranceDurationMs: Long = 0L,
) : View(context) {
  private val geometry = GEOMETRY[glyph]
  private val strokes = geometry?.paths?.map { points ->
    val path = Path().apply {
      moveTo(points[0], points[1])
      if (points.size == 2) lineTo(points[0] + 0.01f, points[1])
      for (index in 2 until points.size step 2) lineTo(points[index], points[index + 1])
    }
    Stroke(path)
  }.orEmpty()
  // Only allocate a measure for a partially drawn stroke.
  private class Stroke(val path: Path) {
    val measure by lazy(LazyThreadSafetyMode.NONE) { PathMeasure(path, false) }
  }

  private val segment = Path()
  private var animator: ValueAnimator? = null
  private var progress = 1f
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    strokeCap = Paint.Cap.ROUND
    strokeJoin = Paint.Join.ROUND
    strokeWidth = 2f
    this.color = color
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    val durationMs = entranceDurationMs
    if (durationMs <= 0L) return
    entranceDurationMs = 0L
    if (Build.VERSION.SDK_INT >= 26 && !ValueAnimator.areAnimatorsEnabled()) return

    updateProgress(0f)
    animator = ValueAnimator.ofFloat(0f, 1f).apply {
      duration = durationMs
      interpolator = LinearInterpolator()
      addUpdateListener { updateProgress(it.animatedFraction) }
      start()
    }
  }

  override fun onDetachedFromWindow() {
    animator?.cancel()
    animator = null
    updateProgress(1f)
    super.onDetachedFromWindow()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val shape = geometry ?: return

    val contentWidth = width - paddingLeft - paddingRight
    val contentHeight = height - paddingTop - paddingBottom
    val scale = min(contentWidth, contentHeight) / 24f

    canvas.save()
    canvas.translate(
      paddingLeft + (contentWidth - 24f * scale) / 2f,
      paddingTop + (contentHeight - 24f * scale) / 2f,
    )
    canvas.scale(scale, scale)

    val outline = ((progress - 0.12f) / 0.5f).coerceIn(0f, 1f)
    shape.circles.forEach { (cx, cy, r) ->
      canvas.drawArc(cx - r, cy - r, cx + r, cy + r, -90f, 360f * outline, false, paint)
    }
    drawStrokes(canvas, outline)
    canvas.restore()
  }

  // Scale the view so the overshoot isn't clipped by the icon's drawing bounds.
  private fun updateProgress(t: Float) {
    progress = t
    val scale = when {
      t < 0.45f -> ease(0.75f, 1f, t / 0.45f)
      t < 0.7f -> ease(1f, 1.22f, (t - 0.45f) / 0.25f)
      t < 0.88f -> ease(1.22f, 0.96f, (t - 0.7f) / 0.18f)
      else -> ease(0.96f, 1f, (t - 0.88f) / 0.12f)
    }
    scaleX = scale
    scaleY = scale
    invalidate()
  }

  private fun ease(from: Float, to: Float, t: Float): Float =
    from + (to - from) * t * t * (3f - 2f * t)

  private fun drawStrokes(canvas: Canvas, outline: Float) {
    // The first warning path is the triangle. Trace it alongside the circle timeline.
    val firstMark = if (glyph == "warning") 1 else 0
    val reveal = ((progress - 0.5f) / 0.5f).coerceIn(0f, 1f)
    val cursor = firstMark + reveal * (strokes.size - firstMark)
    strokes.forEachIndexed { index, stroke ->
      val fraction = if (index < firstMark) outline else cursor - index
      if (fraction >= 1f) {
        canvas.drawPath(stroke.path, paint)
      } else if (fraction > 0f) {
        val measure = stroke.measure
        segment.reset()
        measure.getSegment(0f, measure.length * fraction, segment, true)
        canvas.drawPath(segment, paint)
      }
    }
  }

  private class Geometry(
    val circles: List<Triple<Float, Float, Float>> = emptyList(),
    /** Flattened x/y pairs. A single pair draws a dot. */
    val paths: List<FloatArray>,
  )

  companion object {
    private val circle = listOf(Triple(12f, 12f, 10f))

    private val GEOMETRY = mapOf(
      "success" to Geometry(circle, listOf(floatArrayOf(9f, 12f, 11f, 14f, 15f, 10f))),
      "error" to Geometry(
        circle,
        listOf(floatArrayOf(15f, 9f, 9f, 15f), floatArrayOf(9f, 9f, 15f, 15f)),
      ),
      "warning" to Geometry(
        paths = listOf(
          floatArrayOf(
            12f, 2.6f, 13.73f, 4f, 21.73f, 18f, 22.36f, 20.25f, 20f, 21f,
            4f, 21f, 1.64f, 20.25f, 2.27f, 18f, 10.27f, 4f, 12f, 2.6f,
          ),
          floatArrayOf(12f, 9f, 12f, 13f),
          floatArrayOf(12f, 17f),
        ),
      ),
      "info" to Geometry(circle, listOf(floatArrayOf(12f, 16f, 12f, 12f), floatArrayOf(12f, 8f))),
      "close" to Geometry(
        paths = listOf(floatArrayOf(18f, 6f, 6f, 18f), floatArrayOf(6f, 6f, 18f, 18f)),
      ),
    )
  }
}
