package com.supertoast

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PathMeasure
import android.view.View

/** Bar and ring are child views. The card draws its border using the same renderer. */
@SuppressLint("ViewConstructor")
internal class ToastProgressView(context: Context, private val config: ToastConfig) : View(context) {
  private val density = resources.displayMetrics.density
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    strokeCap = Paint.Cap.ROUND
    strokeWidth = density * when (config.progressStyle) {
      "bar" -> 4f
      "ring" -> 2.5f
      else -> 2f
    }
    color = config.iconColor
  }
  private val path = Path()
  private val segment = Path()
  private val measure = PathMeasure()
  private var fraction = config.progress

  fun setFraction(value: Float) {
    fraction = value
    invalidate()
  }

  override fun onDraw(canvas: Canvas) = drawProgress(canvas, width, height)

  fun drawProgress(canvas: Canvas, width: Int, height: Int) {
    val inset = paint.strokeWidth / 2
    if (width <= inset * 2 || height <= 0) return
    path.reset()
    when (config.progressStyle) {
      "ring" -> path.addArc(inset, inset, width - inset, height - inset, -90f, 360f)
      "border" -> {
        val radius = (density * config.style.borderRadiusDp - inset).coerceAtLeast(0f)
        path.addRoundRect(inset, inset, width - inset, height - inset, radius, radius, Path.Direction.CW)
      }
      "bar" -> {
        path.moveTo(inset, height / 2f)
        path.lineTo(width - inset, height / 2f)
      }
      else -> return
    }
    val alpha = paint.alpha
    paint.alpha = (alpha * 0.18f).toInt()
    canvas.drawPath(path, paint)
    paint.alpha = alpha
    measure.setPath(path, false)
    segment.reset()
    measure.getSegment(0f, fraction * measure.length, segment, true)
    canvas.drawPath(segment, paint)
  }
}
