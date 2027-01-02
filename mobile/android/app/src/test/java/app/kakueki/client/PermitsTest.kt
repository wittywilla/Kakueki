package app.kakueki.client

import app.kakueki.client.Permits.Companion.CLOSED
import app.kakueki.client.Permits.Companion.FOR_GOOD
import app.kakueki.client.Permits.Companion.NEVER
import app.kakueki.client.Permits.Companion.ONCE
import app.kakueki.client.Permits.Companion.after
import app.kakueki.client.Reminders.Plan
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate
import java.time.ZonedDateTime

class PermitsTest {
    @Test fun refusedOnceIsntForGood() {
        assertEquals(ONCE, after(NEVER, again = true, quick = false))
        assertEquals(FOR_GOOD, after(ONCE, again = false, quick = false))
        assertEquals(CLOSED, after(NEVER, again = false, quick = false)) // closed without an answer
        assertEquals(FOR_GOOD, after(NEVER, again = false, quick = true)) // turned off in the settings, so nothing appeared
        assertEquals(ONCE, after(FOR_GOOD, again = true, quick = false)) // allowed again in the settings
    }

    @Test fun onlyServersAtHomeAreNear() {
        fun near(url: String, vararg found: String) = Server.of(url)!!.isNear { found.toList() }
        assertTrue(near("http://192.168.1.20:4649/"))
        assertTrue(near("https://kakueki.local/"))
        assertTrue(near("https://kakueki.example.com/", "192.168.1.20"))
        assertFalse(near("https://kakueki.example.com/", "203.0.113.9"))
        assertFalse(near("http://localhost:4649/"))
        assertFalse(near("http://127.0.0.1:4649/"))
        assertFalse(Server.of("https://kakueki.example.com/")!!.isNear { throw java.net.UnknownHostException() })
    }

    @Test fun onlySensibleReminders() {
        assertEquals(listOf(0, 1, 6), Plan.of("07:05", listOf(6, 0, 1, 0))!!.days)
        assertNotNull(Plan.of("23:59", emptyList()))
        for (time in listOf(null, 7, "", "7:05", "24:00", "12:60", "12:00\n", "12:00:00", "１２:00")) assertNull("$time", Plan.of(time, listOf(1)))
        for (days in listOf(null, listOf(7), listOf(-1), listOf("1"), listOf(1.5), listOf(null), List(8) { 1 })) assertNull("$days", Plan.of("12:00", days))
    }

    @Test fun onlyADayAroundToday() {
        val today = LocalDate.parse("2027-01-01")
        for (day in listOf("2026-12-31", "2027-01-01", "2027-01-02")) assertEquals(day, Reminders.day(day, today).toString())
        for (day in listOf(null, 20270101, "", "2027-1-1", "2027-01-03", "2026-12-30", "+2027-01-01", "2027-01-01T00:00", "9999-12-31")) assertNull("$day", Reminders.day(day, today))
    }

    private fun next(now: String, time: String, vararg days: Int, studied: String? = null) = Plan(time, days.toList()).next(ZonedDateTime.parse(now), studied?.let(LocalDate::parse))?.toString()

    @Test fun theNextReminder() {
        val friday = "2027-01-01T18:00+09:00[Asia/Tokyo]"
        assertEquals("2027-01-01T19:00+09:00[Asia/Tokyo]", next(friday, "19:00", 5))
        assertEquals("2027-01-08T17:00+09:00[Asia/Tokyo]", next(friday, "17:00", 5))
        assertEquals("2027-01-08T18:00+09:00[Asia/Tokyo]", next(friday, "18:00", 5)) // not twice in the same minute
        assertEquals("2027-01-03T09:00+09:00[Asia/Tokyo]", next(friday, "09:00", 0))
        assertEquals("2027-01-08T19:00+09:00[Asia/Tokyo]", next(friday, "19:00", 5, studied = "2027-01-01"))
        assertEquals("2027-01-15T17:00+09:00[Asia/Tokyo]", next(friday, "17:00", 5, studied = "2027-01-08"))
        assertNull(next(friday, "19:00"))
    }

    @Test fun clocksThatChange() {
        assertEquals("2027-03-14T03:30-04:00[America/New_York]", next("2027-03-13T12:00-05:00[America/New_York]", "02:30", 0)) // 2:30 doesn't exist that night
        assertEquals("2027-11-07T01:30-04:00[America/New_York]", next("2027-11-06T12:00-04:00[America/New_York]", "01:30", 0)) // and this one comes twice
        assertEquals("2027-11-08T01:30-05:00[America/New_York]", next("2027-11-07T01:31-04:00[America/New_York]", "01:30", 1))
    }
}
