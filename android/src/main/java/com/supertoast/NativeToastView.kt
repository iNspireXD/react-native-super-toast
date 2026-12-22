package com.supertoast

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.content.Context
import android.content.res.ColorStateList
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Outline
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.net.Uri
import android.os.Build
import android.util.Base64
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.ViewGroup
import android.view.ViewOutlineProvider
import android.view.accessibility.AccessibilityEvent
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import com.facebook.react.common.assets.ReactFontManager
import java.net.HttpURLConnection
import java.net.URL
import kotlin.math.abs
import kotlin.math.roundToInt

/** Toast card with an icon, title, description, buttons, and close control. */
@SuppressLint("ViewConstructor")
class NativeToastView(
  context: Context,
  val config: ToastConfig,
  private val listener: Listener,
) : LinearLayout(context) {
  interface Listener {
    fun onPress()
    fun onAction()
    fun onCancel()
    fun onClose()
    fun onTouching(active: Boolean)
    fun onHold()
    fun onSwipeStart()

    /** Offset along the swipe axis. Negative values move towards dismissal. */
    fun onSwipeMove(offsetPx: Float)
    fun onSwipeEnd(offsetPx: Float, velocity: Float = 0f)
  }

  private val indicator = if (config.progress >= 0f) ToastProgressView(context, config) else null
  private val hasBar = indicator != null && config.progressStyle == "bar"
  private var progressAnimator: ValueAnimator? = null
  private var displayedProgress = config.progress
  private var percentage: TextView? = null
  private var countBadge: ToastCountBadge? = null
  private var countIndex = 0
  private val touchSlop = ViewConfiguration.get(context).scaledTouchSlop
  private val hold = Runnable {
    if (!isSwiping && isTapCandidate) {
      isTapCandidate = false
      listener.onHold()
    }
  }
  private var lastOffset = 0f
  private var lastTime = 0L
  private var velocity = 0f
  private var downX = 0f
  private var downY = 0f
  private var isSwiping = false
  private var isTapCandidate = false
  private var wiggleAnimator: ValueAnimator? = null

  val swipesHorizontally: Boolean
    get() = config.swipeDirection == "horizontal" || config.swipeDirection == "left" || config.swipeDirection == "right"

  fun swipeTranslation(offsetPx: Float): Float {
    val screenTranslation =
      if (config.swipeDirection == "right" || config.swipeDirection == "down") -offsetPx else offsetPx
    return if (!swipesHorizontally && config.position == "bottom-center") {
      -screenTranslation
    } else {
      screenTranslation
    }
  }

  init {
    orientation = HORIZONTAL
    gravity = if (config.description == null) Gravity.CENTER_VERTICAL else Gravity.TOP
    isClickable = true
    importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_YES
    updateAccessibilityLabel()

    background = boxBackground(config.style)
    elevation = dp(4f)
    if (config.island) {
      minimumWidth = dpInt(if (indicator != null || config.description != null) 248f else 182f)
    }
    setPadding(
      dp(config.style.paddingHorizontalDp).roundToInt(),
      dp(config.style.paddingVerticalDp).roundToInt(),
      dp(config.style.paddingHorizontalDp).roundToInt(),
      dpInt(config.style.paddingVerticalDp + if (hasBar) 14f else 0f),
    )

    createIconView()?.let { iconView ->
      val params = iconView.layoutParams as? LayoutParams
        ?: LayoutParams(dpInt(20f), dpInt(20f))
      params.marginEnd = dpInt(if (config.fitContent) 10f else 16f)
      addView(iconView, params)
    }

    val column = LinearLayout(context).apply { orientation = VERTICAL }

    if (config.title.isNotBlank()) {
      column.addView(createText(config.title, config.titleStyle))
    }

    config.description?.let { description ->
      column.addView(
        createText(description, config.descriptionStyle),
        LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
          if (config.title.isNotBlank()) topMargin = dpInt(2f)
        },
      )
    }

    if (config.action != null || config.cancel != null) {
      val buttons = LinearLayout(context).apply {
        orientation = HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
      }
      config.action?.let { buttons.addView(createButton(it) { listener.onAction() }) }
      config.cancel?.let {
        buttons.addView(
          createButton(it) { listener.onCancel() },
          LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
            if (config.action != null) marginStart = dpInt(16f)
          },
        )
      }
      column.addView(
        buttons,
        LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
          topMargin = dpInt(16f)
        },
      )
    }

    val columnWidth = if (config.fitContent) ViewGroup.LayoutParams.WRAP_CONTENT else 0
    addView(column, LayoutParams(columnWidth, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))

    countIndex = childCount
    if (config.duplicateCount > 1) updateCount(config.duplicateCount)

    if (indicator != null) {
      val label = TextView(context).apply {
        setTextColor(config.titleStyle.color)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        gravity = Gravity.END
        typeface = Typeface.DEFAULT_BOLD
        fontFeatureSettings = "tnum"
        minWidth = dpInt(44f)
      }
      percentage = label
      addView(label, LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
        marginStart = dpInt(8f)
      })
      updateProgress(config.progress)
    }

    if (config.closeButton && config.dismissible) {
      val touchPadding = dpInt(6f)
      val close = ToastGlyphView(context, "close", config.closeButtonColor).apply {
        setPadding(touchPadding, touchPadding, touchPadding, touchPadding)
        isClickable = true
        contentDescription = "Close"
        background = RippleDrawable(ColorStateList.valueOf(PRESSED_OVERLAY), null, null)
        setOnClickListener { listener.onClose() }
      }
      // The glyph is 20dp; negative margins keep a 32dp touch target without
      // changing the card layout.
      addView(
        close,
        LayoutParams(dpInt(32f), dpInt(32f)).apply {
          marginStart = dpInt(10f)
          marginEnd = -touchPadding
          topMargin = -touchPadding
          bottomMargin = -touchPadding
        },
      )
    }
  }

  fun updateCount(count: Int) {
    val badge = countBadge ?: ToastCountBadge(context, config).also {
      countBadge = it
      addView(it, countIndex, LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT).apply {
        marginStart = dpInt(8f)
      })
    }
    badge.showCount(count)
    updateAccessibilityLabel()
    if (isAttachedToWindow) announceForAccessibility(contentDescription)
  }

  private fun updateAccessibilityLabel() {
    contentDescription = listOfNotNull(
      config.title.takeIf { it.isNotBlank() }, countBadge?.contentDescription, config.description, percentage?.text
    ).joinToString(". ")
  }

  fun updateProgress(progress: Float) {
    if (config.countdown) {
      setProgressLabel("${kotlin.math.ceil(progress * config.durationMs.toDouble() / 1000).toInt()}s")
    }
    progressAnimator?.cancel()
    if (!isAttachedToWindow || displayedProgress == progress || config.progressStyle == "none") {
      drawFraction(progress)
      return
    }
    val distance = abs(progress - displayedProgress)
    progressAnimator = ValueAnimator.ofFloat(displayedProgress, progress).apply {
      duration = (85L + (distance * 420).toLong()).coerceAtMost(280L)
      interpolator = android.view.animation.LinearInterpolator()
      addUpdateListener { drawFraction(it.animatedValue as Float) }
      start()
    }
  }

  private fun setProgressLabel(label: String) {
    if (percentage?.text == label) return
    percentage?.text = label
    updateAccessibilityLabel()
  }

  private fun drawFraction(value: Float) {
    if (!config.countdown) setProgressLabel("${(value * 100).roundToInt()}%")
    displayedProgress = value
    indicator?.setFraction(value)
    if (hasBar || config.progressStyle == "border") invalidate()
  }

  override fun dispatchDraw(canvas: Canvas) {
    super.dispatchDraw(canvas)
    if (hasBar) {
      canvas.save()
      canvas.translate(paddingLeft.toFloat(), height - paddingBottom + dp(10f))
      indicator?.drawProgress(canvas, width - paddingLeft - paddingRight, dpInt(4f))
      canvas.restore()
    } else if (config.progressStyle == "border") {
      indicator?.drawProgress(canvas, width, height)
    }
  }

  var islandLift = 0
    private set

  fun setIslandLift(lift: Int) {
    if (islandLift == lift) return
    setPadding(paddingLeft, paddingTop - islandLift + lift, paddingRight, paddingBottom)
    islandLift = lift
  }

  private var revealAnimator: ValueAnimator? = null
  private var revealFraction = 1f
  private var previousIslandWidth = 0
  private val islandOutline = object : ViewOutlineProvider() {
    override fun getOutline(view: View, outline: Outline) {
      val docked = islandLift > 0
      val updating = previousIslandWidth > 0
      val seedWidth = if (updating) previousIslandWidth else dpInt(if (docked) 44f else 104f)
      val seedHeight = if (updating) height else dpInt(34f)
      val insetX = ((width - seedWidth).coerceAtLeast(0) * (1f - revealFraction) / 2).roundToInt()
      val insetY = ((height - seedHeight).coerceAtLeast(0) * (1f - revealFraction)).roundToInt()
      outline.setRoundRect(insetX, if (docked) 0 else insetY / 2,
        width - insetX, height - if (docked) insetY else insetY / 2, dp(config.style.borderRadiusDp))
    }
  }

  // Grow the shell from the camera without stretching the text or icons.
  fun revealIsland(previousWidth: Int = 0) {
    if (Build.VERSION.SDK_INT >= 26 && !ValueAnimator.areAnimatorsEnabled()) return
    previousIslandWidth = previousWidth
    clipToOutline = true
    outlineProvider = islandOutline
    revealAnimator = ValueAnimator.ofFloat(0f, 1f).apply {
      duration = (config.motionMs * 1.5f).toLong()
      interpolator = android.view.animation.PathInterpolator(0.2f, 0.8f, 0.2f, 1f)
      addUpdateListener {
        revealFraction = it.animatedFraction
        invalidateOutline()
      }
      start()
    }
  }

  fun collapseIsland(fraction: Float) {
    revealAnimator?.cancel()
    revealAnimator = null
    previousIslandWidth = 0
    clipToOutline = true
    outlineProvider = islandOutline
    revealFraction = 1f - fraction
    invalidateOutline()
  }

  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    val spec = if (config.fitContent) {
      val limit = if (islandLift > 0) {
        // Leave room on both sides for the clock and status icons.
        (resources.displayMetrics.widthPixels - dpInt(184f)).coerceIn(dpInt(172f), dpInt(240f))
      } else minOf(resources.displayMetrics.widthPixels - dpInt(32f), dpInt(500f))
      MeasureSpec.makeMeasureSpec(minOf(MeasureSpec.getSize(widthMeasureSpec), limit), MeasureSpec.AT_MOST)
    } else widthMeasureSpec
    super.onMeasure(spec, heightMeasureSpec)
  }

  private fun boxBackground(style: ToastBoxStyle) = GradientDrawable().apply {
    shape = GradientDrawable.RECTANGLE
    cornerRadius = dp(style.borderRadiusDp)
    setColor(style.backgroundColor)
    if (style.borderWidthDp > 0f) {
      setStroke(dp(style.borderWidthDp).roundToInt().coerceAtLeast(1), style.borderColor)
    }
  }

  private fun createText(value: String, style: ToastTextStyle) = TextView(context).apply {
    text = value
    applyTextStyle(style)
  }

  private fun TextView.applyTextStyle(style: ToastTextStyle) {
    setTextColor(style.color)
    setTextSize(TypedValue.COMPLEX_UNIT_SP, style.fontSizeSp)
    typeface = resolveTypeface(style)
    includeFontPadding = false
    style.lineHeightSp?.let { lineHeightSp ->
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        lineHeight = TypedValue.applyDimension(
          TypedValue.COMPLEX_UNIT_SP,
          lineHeightSp,
          resources.displayMetrics,
        ).roundToInt()
      }
    }
  }

  private fun createButton(button: ToastButtonConfig, onClick: () -> Unit) = TextView(context).apply {
    text = button.label
    maxLines = 1
    applyTextStyle(button.textStyle)
    setPadding(
      dp(button.style.paddingHorizontalDp).roundToInt(),
      dp(button.style.paddingVerticalDp).roundToInt(),
      dp(button.style.paddingHorizontalDp).roundToInt(),
      dp(button.style.paddingVerticalDp).roundToInt(),
    )
    val mask = GradientDrawable().apply {
      cornerRadius = dp(button.style.borderRadiusDp)
      setColor(Color.WHITE)
    }
    background = RippleDrawable(
      ColorStateList.valueOf(PRESSED_OVERLAY),
      boxBackground(button.style),
      mask,
    )
    isClickable = true
    setOnClickListener { onClick() }
  }

  private fun resolveTypeface(style: ToastTextStyle): Typeface {
    val weight = style.fontWeight.coerceIn(1, 1000)
    val family = style.fontFamily
    if (family != null) {
      return ReactFontManager.getInstance().getTypeface(family, weight, false, context.assets)
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      return Typeface.create(Typeface.DEFAULT, weight, false)
    }
    return if (weight >= 600) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
  }

  private fun createIconView(): View? {
    if (indicator != null && config.progressStyle == "ring") return indicator
    if (indicator != null && config.icon == null && config.variant == "loading") return null
    val icon = config.icon ?: return createStateIconView()

    return when (icon.type) {
      "font" -> {
        val glyph = icon.glyph?.takeIf { it.isNotBlank() } ?: return null
        val size = icon.sizeDp ?: 20
        TextView(context).apply {
          text = glyph
          setTextSize(TypedValue.COMPLEX_UNIT_DIP, size.toFloat())
          setTextColor(icon.color ?: config.iconColor)
          gravity = Gravity.CENTER
          includeFontPadding = false
          typeface = icon.fontFamily?.let {
            ReactFontManager.getInstance().getTypeface(it, Typeface.NORMAL, context.assets)
          }
          layoutParams = LayoutParams(dpInt(size.toFloat()), dpInt(size.toFloat()))
        }
      }

      "image" -> {
        val uri = icon.uri?.takeIf { it.isNotBlank() } ?: return null
        ImageView(context).apply {
          layoutParams = LayoutParams(
            dpInt((icon.widthDp ?: icon.sizeDp ?: 20).toFloat()),
            dpInt((icon.heightDp ?: icon.sizeDp ?: 20).toFloat()),
          )
          adjustViewBounds = true
          scaleType = ImageView.ScaleType.CENTER_INSIDE
          icon.tintColor?.let { imageTintList = ColorStateList.valueOf(it) }
          applyCornerRadius(icon.cornerRadiusDp)
          loadImageUri(uri)
        }
      }

      else -> {
        val value = icon.value?.takeIf { it.isNotBlank() } ?: return null
        TextView(context).apply {
          text = value
          setTextSize(TypedValue.COMPLEX_UNIT_DIP, (icon.sizeDp ?: 20).toFloat())
          setTextColor(icon.color ?: config.iconColor)
          gravity = Gravity.CENTER
          includeFontPadding = false
          layoutParams = LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
          )
        }
      }
    }
  }

  private fun createStateIconView(): View? = when (config.variant) {
    "loading" -> ProgressBar(context, null, android.R.attr.progressBarStyleSmall).apply {
      isIndeterminate = true
      indeterminateTintList = ColorStateList.valueOf(config.iconColor)
    }
    "success", "error", "warning", "info" ->
      ToastGlyphView(context, config.variant, config.iconColor, config.iconAnimationDurationMs)
    else -> null
  }

  private fun ImageView.applyCornerRadius(radiusDp: Int) {
    if (radiusDp <= 0) return

    clipToOutline = true
    outlineProvider = object : ViewOutlineProvider() {
      override fun getOutline(view: View, outline: Outline) {
        outline.setRoundRect(0, 0, view.width, view.height, dp(radiusDp.toFloat()))
      }
    }
  }

  private fun ImageView.loadImageUri(uri: String) {
    when {
      uri.startsWith("http://") || uri.startsWith("https://") -> loadNetworkImage(uri)
      uri.startsWith("asset:/") -> loadAssetImage(uri)
      uri.startsWith("data:image/") -> loadDataUri(uri)
      Uri.parse(uri).scheme == null -> loadDrawableResource(uri)
      else -> setImageURI(Uri.parse(uri))
    }
  }

  @SuppressLint("DiscouragedApi")
  private fun ImageView.loadDrawableResource(name: String) {
    try {
      val resourceId = resources.getIdentifier(
        name.lowercase().replace("-", "_"),
        "drawable",
        context.packageName,
      )
      if (resourceId != 0) setImageResource(resourceId)
    } catch (_: Throwable) {
      // Icon loading must never crash toast rendering.
    }
  }

  private fun ImageView.loadDataUri(uri: String) {
    try {
      val encoded = uri.substringAfter(',', missingDelimiterValue = "")
      if (encoded.isEmpty()) return

      val bytes = Base64.decode(encoded, Base64.DEFAULT)
      setImageBitmap(BitmapFactory.decodeByteArray(bytes, 0, bytes.size))
    } catch (_: Throwable) {
      // Icon loading must never crash toast rendering.
    }
  }

  private fun ImageView.loadNetworkImage(uri: String) {
    Thread {
      try {
        val connection = (URL(uri).openConnection() as HttpURLConnection).apply {
          connectTimeout = 5000
          readTimeout = 5000
        }
        val bitmap = connection.inputStream.use { BitmapFactory.decodeStream(it) }
        post { setImageBitmap(bitmap) }
      } catch (_: Throwable) {
        // Icon loading must never crash toast rendering.
      }
    }.start()
  }

  private fun ImageView.loadAssetImage(uri: String) {
    try {
      val path = uri.removePrefix("asset:/").removePrefix("/")
      val bitmap = context.assets.open(path).use { BitmapFactory.decodeStream(it) }
      setImageBitmap(bitmap)
    } catch (_: Throwable) {
      // Icon loading must never crash toast rendering.
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    announceForAccessibility(contentDescription)
    sendAccessibilityEvent(AccessibilityEvent.TYPE_ANNOUNCEMENT)
    playToastHaptic(config.haptic)
    if (config.sound.isNotBlank()) playToastSound(context, config.sound)
  }

  override fun onDetachedFromWindow() {
    removeCallbacks(hold)
    progressAnimator?.cancel()
    revealAnimator?.cancel()
    wiggleAnimator?.cancel()
    super.onDetachedFromWindow()
  }

  fun wiggle() {
    wiggleAnimator?.cancel()
    wiggleAnimator = ValueAnimator.ofFloat(1f, 1.035f).apply {
      duration = 150
      repeatCount = 3
      repeatMode = ValueAnimator.REVERSE
      addUpdateListener {
        val value = it.animatedValue as Float
        scaleX = value
        scaleY = value
      }
      start()
    }
  }

  // Buttons inside the card consume taps, so swipes are stolen here once the
  // gesture clearly moves along the dismiss axis.
  override fun onInterceptTouchEvent(event: MotionEvent): Boolean {
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> startGesture(event)
      MotionEvent.ACTION_MOVE -> if (!isSwiping && shouldStartSwipe(event)) {
        beginSwipe()
        return true
      }
    }
    return isSwiping
  }

  @SuppressLint("ClickableViewAccessibility")
  override fun onTouchEvent(event: MotionEvent): Boolean {
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        startGesture(event)
        isPressed = true
        if (config.pauseOnTouch) listener.onTouching(true)
        if (config.longPressEnabled) postDelayed(hold, 450L)
      }

      MotionEvent.ACTION_MOVE -> {
        if (!isSwiping) {
          if (shouldStartSwipe(event)) {
            beginSwipe()
          } else if (abs(event.rawX - downX) > touchSlop || abs(event.rawY - downY) > touchSlop) {
            isTapCandidate = false
            isPressed = false
          }
        }
        if (isSwiping) {
          val offset = swipeOffset(event)
          val delta = event.eventTime - lastTime
          if (delta > 0) velocity = (offset - lastOffset) * 1000f / delta
          lastTime = event.eventTime
          lastOffset = offset
          listener.onSwipeMove(offset)
        }
      }

      MotionEvent.ACTION_UP -> {
        when {
          isSwiping -> listener.onSwipeEnd(swipeOffset(event), if (event.eventTime - lastTime < 100) velocity else 0f)
          isTapCandidate -> performClick()
        }
        endGesture()
      }

      MotionEvent.ACTION_CANCEL -> {
        if (isSwiping) listener.onSwipeEnd(0f)
        endGesture()
      }
    }
    return true
  }

  override fun performClick(): Boolean {
    super.performClick()
    listener.onPress()
    return true
  }

  private fun startGesture(event: MotionEvent) {
    lastTime = event.eventTime
    lastOffset = 0f
    velocity = 0f
    downX = event.rawX
    downY = event.rawY
    isSwiping = false
    isTapCandidate = true
  }

  private fun endGesture() {
    removeCallbacks(hold)
    if (config.pauseOnTouch && !isSwiping) listener.onTouching(false)
    isPressed = false
    isSwiping = false
    isTapCandidate = false
    parent?.requestDisallowInterceptTouchEvent(false)
  }

  private fun beginSwipe() {
    isSwiping = true
    isTapCandidate = false
    isPressed = false
    parent?.requestDisallowInterceptTouchEvent(true)
    listener.onSwipeStart()
  }

  private fun shouldStartSwipe(event: MotionEvent): Boolean {
    if (!config.dismissible || !config.swipeEnabled) return false
    val dx = abs(event.rawX - downX)
    val dy = abs(event.rawY - downY)
    return if (swipesHorizontally) dx > touchSlop && dx > dy else dy > touchSlop && dy > dx
  }

  private fun swipeOffset(event: MotionEvent): Float {
    val axisOffset = if (swipesHorizontally) event.rawX - downX else event.rawY - downY
    val raw = if (config.swipeDirection == "right" || config.swipeDirection == "down") {
      -axisOffset
    } else {
      axisOffset
    }
    if (raw < 0f || config.swipeDirection == "horizontal") return raw
    if (!config.rubberBand) return 0f

    // Elastic resistance away from the dismiss direction.
    val distance = raw / resources.displayMetrics.density
    return dp(distance * 0.4f / (1f + distance * 0.02f))
  }

  private fun dp(value: Float): Float = value * resources.displayMetrics.density

  private fun dpInt(value: Float): Int = dp(value).roundToInt()

  companion object {
    private const val PRESSED_OVERLAY = 0x1F000000
  }
}
