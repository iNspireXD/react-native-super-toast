package com.supertoast

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer

/** Short local cues only. Never request audio focus or change the ringer mode. */
internal fun playToastSound(context: Context, name: String) {
  val manager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
  if (manager.ringerMode != AudioManager.RINGER_MODE_NORMAL) return
  val resource = when (name) {
    "supertoast_chime" -> R.raw.supertoast_chime
    "supertoast_pop" -> R.raw.supertoast_pop
    "supertoast_alert" -> R.raw.supertoast_alert
    "supertoast_error" -> R.raw.supertoast_error
    else -> context.resources.getIdentifier(name, "raw", context.packageName)
  }
  if (resource == 0) return
  val player = MediaPlayer()
  try {
    player.setAudioAttributes(AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
    context.resources.openRawResourceFd(resource).use { source ->
      player.setDataSource(source.fileDescriptor, source.startOffset, source.length)
    }
    player.setOnCompletionListener { it.release() }
    player.setOnErrorListener { media, _, _ -> media.release(); true }
    player.setOnPreparedListener { it.start() }
    player.prepareAsync()
  } catch (_: Exception) {
    player.release()
  }
}
