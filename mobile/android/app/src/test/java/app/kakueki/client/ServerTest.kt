package app.kakueki.client

import android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE
import android.webkit.PermissionRequest.RESOURCE_VIDEO_CAPTURE
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.io.IOException
import java.net.ConnectException
import java.net.ServerSocket
import java.net.SocketTimeoutException
import java.net.UnknownHostException
import java.security.cert.CertificateException
import javax.net.ssl.SSLHandshakeException
import kotlin.concurrent.thread

/** The same table the page and the iOS app are tested against. */
class ServerTest {
    private val table = File("../../test/addresses.json").readText()
    private fun pairs(from: String) = Regex("""\["([^"]*)", "([^"]*)"]""").findAll(table.substringAfter("\"$from\": [").substringBefore("]]") + "]").map { it.groupValues[1] to it.groupValues[2] }.toList()

    @Test fun plainHttpOnlyAtHome() {
        val open = Regex(""""(\S+?)": (true|false)""").findAll(table).toList()
        assertTrue(open.size > 20)
        for (m in open) assertEquals(m.groupValues[1], m.groupValues[2].toBoolean(), Server.of(m.groupValues[1]) != null)
    }

    @Test fun onlyTheChosenServerCounts() {
        for (which in listOf("same", "other")) {
            val list = pairs(which)
            assertTrue(list.size > 2)
            for ((mine, theirs) in list) assertEquals("$mine $theirs", which == "same", Server.of(mine)!!.owns(theirs))
        }
    }

    @Test fun onlyTheMicrophoneAndOnlyForTheServer() {
        val mine = Server.of("https://kakueki.example.com/")!!
        val listen = arrayOf(RESOURCE_AUDIO_CAPTURE)
        assertTrue(StationPage.mayListen(mine, "https://kakueki.example.com/", listen))
        assertTrue(StationPage.mayListen(Server.demo, "https://kakueki.app/", listen))
        assertFalse(StationPage.mayListen(mine, "https://kakueki.example.com/", arrayOf(RESOURCE_VIDEO_CAPTURE)))
        assertFalse(StationPage.mayListen(mine, "https://kakueki.example.com/", arrayOf(RESOURCE_AUDIO_CAPTURE, RESOURCE_VIDEO_CAPTURE)))
        assertFalse(StationPage.mayListen(mine, "https://evil.example/", listen))
        assertFalse(StationPage.mayListen(mine, "http://kakueki.example.com/", listen))
    }

    @Test fun eachFailureHasItsReason() {
        assertEquals("cert", Checker.why(SSLHandshakeException("no").apply { initCause(CertificateException()) }))
        assertEquals("tls", Checker.why(SSLHandshakeException("no")))
        assertEquals("notfound", Checker.why(UnknownHostException()))
        assertEquals("refused", Checker.why(ConnectException("Connection refused")))
        assertEquals("timeout", Checker.why(SocketTimeoutException()))
        assertEquals("timeout", Checker.why(IOException()))
    }

    @Test fun aRedirectCantLeadOutOfTheRules() {
        ServerSocket(0).use { door ->
            thread { door.accept().use { it.getInputStream().read(ByteArray(4096)); it.getOutputStream().write("HTTP/1.1 302 Found\r\nLocation: http://public.example.com/\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".toByteArray()) } }
            assertEquals(mapOf("failed" to "insecure"), Checker.check(Server.of("http://127.0.0.1:${door.localPort}/")!!, true))
        }
    }
}
