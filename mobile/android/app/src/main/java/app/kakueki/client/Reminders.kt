package app.kakueki.client

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Settings
import androidx.core.content.edit
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZonedDateTime

/** A friendly nudge at the times the person chose. They're kept on this device, and only Android's ordinary, roughly timed alarms are used. */
object Reminders {
    /** `days` has 0 for Sunday, as in the page. */
    class Plan(val time: String, val days: List<Int>) {
        /** The next moment after `now`, leaving out a day that has been studied already. A time that the clocks skip moves forward with them. */
        fun next(now: ZonedDateTime, studied: LocalDate?): ZonedDateTime? = (0L..14L).asSequence().map { now.toLocalDate().plusDays(it) }
            .filter { it != studied && it.dayOfWeek.value % 7 in days }.map { ZonedDateTime.of(it, LocalTime.parse(time), now.zone) }.firstOrNull { it > now }

        companion object {
            /** Null unless everything about it makes sense. It comes from a page. */
            fun of(time: Any?, days: List<Any?>?) = if (time is String && Regex("([01][0-9]|2[0-3]):[0-5][0-9]").matches(time) && days != null && days.size <= 7 && days.all { it is Int && it in 0..6 }) Plan(time, days.map { it as Int }.distinct().sorted()) else null
        }
    }

    private const val CHANNEL = "reminders"
    private const val DAY = "day"
    private fun saved(on: Context) = on.getSharedPreferences("reminders", Context.MODE_PRIVATE)
    private fun manager(on: Context) = on.getSystemService(NotificationManager::class.java)

    fun plan(on: Context) = saved(on).run { Plan.of(getString("time", null), getString("days", null)?.split(",")?.map { it.toIntOrNull() }) }

    /** Null stops them. */
    fun set(on: Context, plan: Plan?) {
        saved(on).edit { if (plan == null) { remove("time"); remove("days") } else { putString("time", plan.time); putString("days", plan.days.joinToString(",")) } }
        if (plan == null) hush(on) else channel(on)
        schedule(on)
    }

    /** A day that a page says has been studied. Null unless it's today, or a day either side in case midnight has just passed. */
    fun day(text: Any?, today: LocalDate) = (-1L..1L).map(today::plusDays).find { it.toString() == text }

    fun studied(on: Context, day: LocalDate) {
        if (day == studied(on)) return
        saved(on).edit { putString("studied", day.toString()) }
        hush(on)
        schedule(on)
    }

    private fun studied(on: Context) = saved(on).getString("studied", null)?.let(LocalDate::parse)

    /**
     * Android forgets alarms when it restarts, and works them out from the wrong time when the clock or time zone changes, so this runs again after each.
     * The first alarm comes within about ten minutes, but waits while the device sleeps deeply. The second can come then, within about an hour. Whichever is first replaces both.
     */
    fun schedule(on: Context) {
        val alarms = on.getSystemService(AlarmManager::class.java)
        val next = plan(on)?.next(ZonedDateTime.now(), studied(on))
        for (n in 0..1) {
            val go = PendingIntent.getBroadcast(on, n, Intent(on, Bell::class.java).setAction(Bell.RING).putExtra(DAY, next?.toLocalDate().toString()), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            val at = next?.toInstant()?.toEpochMilli()
            if (at == null) alarms.cancel(go) else if (n == 0) alarms.setWindow(AlarmManager.RTC_WAKEUP, at, 600_000, go) else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, go)
        }
    }

    fun ring(on: Context, intent: Intent) {
        val day = runCatching { LocalDate.parse(intent.getStringExtra(DAY)) }.getOrNull()
        if (day != null && plan(on) != null && day != studied(on) && !MainActivity.inFront && allowed(on)) show(on, day.dayOfWeek)
        schedule(on)
    }

    private fun show(on: Context, day: DayOfWeek) {
        channel(on)
        val text = on.resources.getStringArray(R.array.reminder_texts)[day.value % 7]
        // The same as pressing the app's icon, so a lesson that's already open stays as it is.
        val open = Intent(on, MainActivity::class.java).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        manager(on).notify(1, Notification.Builder(on, CHANNEL).setSmallIcon(R.drawable.ic_reminder).setColor(on.getColor(R.color.night))
            .setContentTitle(on.resources.getStringArray(R.array.reminder_titles)[day.value % 7]).setContentText(text).setStyle(Notification.BigTextStyle().bigText(text))
            .setCategory(Notification.CATEGORY_REMINDER).setContentIntent(PendingIntent.getActivity(on, 0, open, PendingIntent.FLAG_IMMUTABLE)).setAutoCancel(true).build())
    }

    fun hush(on: Context) = manager(on).cancel(1)

    fun channel(on: Context) = manager(on).createNotificationChannel(NotificationChannel(CHANNEL, on.getString(R.string.reminders), NotificationManager.IMPORTANCE_DEFAULT).apply { description = on.getString(R.string.reminders_about) })

    /** False if notifications are off for the app, or only for reminders. */
    fun allowed(on: Context) = manager(on).areNotificationsEnabled() && !isOff(on)
    private fun isOff(on: Context) = manager(on).getNotificationChannel(CHANNEL)?.importance == NotificationManager.IMPORTANCE_NONE

    /** The channel's own page if only that is off. The app's page mustn't be given the channel, or Android shows a switch there that does nothing. */
    fun settings(on: Context) = (if (manager(on).areNotificationsEnabled() && isOff(on)) Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_CHANNEL_ID, CHANNEL) else Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS))
        .putExtra(Settings.EXTRA_APP_PACKAGE, on.packageName)
}

/** Woken by our own alarms, and by Android whenever those need setting again. */
class Bell : BroadcastReceiver() {
    override fun onReceive(on: Context, intent: Intent) {
        when (intent.action) {
            RING -> Reminders.ring(on, intent)
            Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED, Intent.ACTION_TIMEZONE_CHANGED, Intent.ACTION_TIME_CHANGED -> Reminders.schedule(on)
        }
    }

    companion object { const val RING = "app.kakueki.client.RING" }
}
