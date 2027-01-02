package app.kakueki.client

import android.Manifest.permission.ACCESS_LOCAL_NETWORK
import android.Manifest.permission.CAMERA
import android.Manifest.permission.POST_NOTIFICATIONS
import android.Manifest.permission.RECORD_AUDIO
import android.annotation.SuppressLint
import android.app.AlertDialog
import android.content.Intent
import android.content.SharedPreferences
import android.content.pm.PackageManager.FEATURE_CAMERA_ANY
import android.content.pm.PackageManager.FEATURE_MICROPHONE
import android.content.pm.PackageManager.PERMISSION_GRANTED
import android.os.Build
import android.os.SystemClock
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts.RequestPermission
import androidx.core.content.edit
import androidx.core.net.toUri
import java.net.InetAddress
import kotlin.concurrent.thread

/** Everything Kakueki ever asks a person to allow, and how each one stands. The names and states are the ones client/permissions.js uses. */
@SuppressLint("InlinedApi") // the newer names are only used on the Android versions that have them
class Permits(private val app: ComponentActivity, prefs: () -> SharedPreferences) {
    private val saved by lazy(prefs)
    private var done: (() -> Unit)? = null
    private val asker = app.registerForActivityResult(RequestPermission()) { done?.also { done = null }?.invoke() }

    fun state(name: String, near: Boolean = false) = when (name) {
        NOTIFICATIONS -> if (Build.VERSION.SDK_INT >= 33 && !has(POST_NOTIFICATIONS)) state(POST_NOTIFICATIONS) else if (Reminders.allowed(app)) "granted" else "denied"
        MICROPHONE -> if (app.packageManager.hasSystemFeature(FEATURE_MICROPHONE)) state(RECORD_AUDIO) else "unavailable"
        CAMERA_ -> if (app.packageManager.hasSystemFeature(FEATURE_CAMERA_ANY)) state(CAMERA) else "unavailable"
        else -> if (guarded && near) state(ACCESS_LOCAL_NETWORK) else "unneeded"
    }

    /** Shows Android's question if it still can, then says how things stand. Only one question at a time. It tries even after a final no, because that may have been changed in the settings, and Android answers at once if it won't ask. */
    fun ask(name: String, near: Boolean = false, then: (String) -> Unit) {
        val which = mapOf(NOTIFICATIONS to POST_NOTIFICATIONS, MICROPHONE to RECORD_AUDIO, CAMERA_ to CAMERA, HOME to ACCESS_LOCAL_NETWORK).getValue(name)
        val old = which == POST_NOTIFICATIONS && Build.VERSION.SDK_INT < 33 // no question for it yet, only the settings
        if (old || has(which) || state(name, near) !in listOf("ask", "denied") || done != null) return then(state(name, near))
        if (name == NOTIFICATIONS) Reminders.channel(app)
        val at = SystemClock.elapsedRealtime()
        done = {
            if (!has(which)) saved.edit { putInt(which, after(saved.getInt(which, NEVER), app.shouldShowRequestPermissionRationale(which), SystemClock.elapsedRealtime() - at < 400)) }
            then(state(name, near))
        }
        asker.launch(which)
    }

    /** For when Android won't ask again. `text` says what doesn't work, and the button leads to where it can be changed. */
    fun explain(text: Int, name: String) {
        AlertDialog.Builder(app).setMessage(text).setNegativeButton(R.string.not_now, null).setPositiveButton(R.string.settings) { _, _ -> openSettings(name) }.show()
    }

    fun openSettings(name: String): Boolean {
        val to = if (name == NOTIFICATIONS) Reminders.settings(app) else Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, "package:${app.packageName}".toUri())
        return runCatching { app.startActivity(to) }.isSuccess
    }

    // Android 17 asks before an app can reach the home network, but only for apps made for it. Google says older ones shouldn't ask: they're let in already.
    private val guarded by lazy { Build.VERSION.SDK_INT >= 37 && app.applicationInfo.targetSdkVersion >= 37 }

    /** Asks for the home network if this server is on it. `then` always runs, because with a VPN such as Tailscale a refusal may not matter. */
    fun reach(server: Server, ask: Boolean = true, then: (near: Boolean) -> Unit) {
        if (!guarded) return then(false)
        thread {
            val near = server.isNear { InetAddress.getAllByName(it).map { a -> a.hostAddress.orEmpty() } }
            app.runOnUiThread { if (near && ask) ask(HOME, true) { then(true) } else then(near) }
        }
    }

    fun isShut(near: Boolean) = state(HOME, near) in listOf("ask", "denied")

    /** The reason to give when a server didn't answer. */
    fun why(reason: String, near: Boolean, quiet: Boolean = false): String {
        if (reason !in listOf("timeout", "notfound", "refused") || !isShut(near)) return reason
        if (!quiet && state(HOME, near) == "denied") explain(R.string.no_home, HOME)
        return "network"
    }

    private fun has(which: String) = app.checkSelfPermission(which) == PERMISSION_GRANTED

    private fun state(which: String): String {
        if (has(which)) { if (saved.contains(which)) saved.edit { remove(which) }; return "granted" }
        return if (saved.getInt(which, NEVER) == FOR_GOOD && !app.shouldShowRequestPermissionRationale(which)) "denied" else "ask"
    }

    companion object {
        const val NOTIFICATIONS = "notifications"
        const val MICROPHONE = "microphone"
        const val CAMERA_ = "camera"
        const val HOME = "localNetwork"
        val names = listOf(NOTIFICATIONS, MICROPHONE, HOME, CAMERA_)

        const val NEVER = 0
        const val CLOSED = 1 // the question was closed without an answer, or never appeared
        const val ONCE = 2
        const val FOR_GOOD = 3

        /**
         * Android doesn't say when it has stopped asking. `again` is its hint that it still will, which is also false before the first answer.
         * So it has stopped if the hint was there before and has gone, if the answer came too quickly for anyone to have read the question, or if nothing came of it twice.
         */
        fun after(before: Int, again: Boolean, quick: Boolean) = if (again) ONCE else if (quick || before != NEVER) FOR_GOOD else CLOSED
    }
}
