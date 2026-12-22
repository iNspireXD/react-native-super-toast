package com.supertoast

import android.os.Build
import android.view.HapticFeedbackConstants as Feedback
import android.view.View

/** Use system feedback so device settings apply without vibration permissions. */
internal fun View.playToastHaptic(kind: String) {
  val effect = when (kind) {
    "light", "soft" -> Feedback.KEYBOARD_TAP
    "selection" -> Feedback.CLOCK_TICK
    "medium", "rigid" -> Feedback.VIRTUAL_KEY
    "heavy", "warning" -> Feedback.LONG_PRESS
    "success" -> if (Build.VERSION.SDK_INT >= 30) Feedback.CONFIRM else Feedback.VIRTUAL_KEY
    "error" -> if (Build.VERSION.SDK_INT >= 30) Feedback.REJECT else Feedback.LONG_PRESS
    else -> return
  }
  try {
    performHapticFeedback(effect)
  } catch (_: RuntimeException) {
    // Vendor feedback failures must never interrupt toast presentation.
  }
}
