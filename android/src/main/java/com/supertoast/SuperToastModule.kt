package com.supertoast

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.UiThreadUtil

class SuperToastModule(private val reactContext: ReactApplicationContext) : NativeSuperToastSpec(reactContext) {
  private val host = ToastDialogHost(reactContext, ::emitEvent)

  override fun getName(): String = NAME

  override fun show(options: ReadableMap) {
    val config = ToastConfig.from(options) ?: return
    UiThreadUtil.runOnUiThread { host.show(config) }
  }

  override fun dismiss(id: String?) {
    UiThreadUtil.runOnUiThread { host.dismiss(id) }
  }

  override fun setProgress(id: String, progress: Double) {
    UiThreadUtil.runOnUiThread { host.setProgress(id, progress.toFloat()) }
  }

  override fun setPaused(id: String, paused: Boolean) {
    UiThreadUtil.runOnUiThread { host.setPaused(id, paused) }
  }

  override fun wiggle(id: String) {
    UiThreadUtil.runOnUiThread { host.wiggle(id) }
  }

  private fun emitEvent(id: String, type: String) {
    if (!reactContext.hasActiveReactInstance()) return

    val payload = Arguments.createMap().apply {
      putString("id", id)
      putString("type", type)
    }
    emitOnToastEvent(payload)
  }

  companion object {
    const val NAME = "SuperToast"
  }
}
