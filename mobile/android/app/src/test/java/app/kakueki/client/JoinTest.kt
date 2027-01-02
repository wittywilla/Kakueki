package app.kakueki.client

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.net.ServerSocket
import java.net.Socket
import kotlin.concurrent.thread

class JoinTest {
    /** Answers one request, and gives back what was asked along with what Join made of it. */
    private fun ask(answer: ByteArray, what: String = "POST /api/sync", body: List<ByteArray> = emptyList(), cookie: String = ""): Triple<String, Map<String, Any?>, List<String>> {
        var heard = ""
        ServerSocket(0).use { door ->
            val at = thread { door.accept().use { s -> heard = hear(s); s.getOutputStream().run { write(answer); flush() } } }
            val pieces = mutableListOf<String>()
            val found = Join.carry(Server.of("http://127.0.0.1:${door.localPort}/")!!, what, body, cookie, false, pieces::add)
            at.join()
            return Triple(heard, found, pieces)
        }
    }

    private fun hear(s: Socket): String {
        val all = StringBuilder()
        val r = s.getInputStream().reader()
        while (!all.endsWith("\r\n\r\n")) all.append(r.read().toChar())
        val more = Regex("Content-Length: (\\d+)", RegexOption.IGNORE_CASE).find(all)?.groupValues?.get(1)?.toInt() ?: 0
        while (all.toString().substringAfter("\r\n\r\n").toByteArray().size < more) all.append(r.read().toChar())
        return all.toString()
    }

    private fun http(status: String, body: String, more: String = "") = "HTTP/1.1 $status\r\nContent-Length: ${body.toByteArray().size}\r\n${more}Connection: close\r\n\r\n$body".toByteArray()

    @Test fun carriesABodyAndTheSignIn() {
        val (heard, found, pieces) = ask(http("200 OK", """{"ok":"駅🐈"}""", "Set-Cookie: other=1\r\nSet-Cookie: kakueki_4649=ab12; HttpOnly\r\n"), body = listOf("{\"a\":".toByteArray(), "\"猫\"}".toByteArray()), cookie = "kakueki_4649=0f")
        assertTrue(heard, heard.startsWith("POST /api/sync HTTP/1.1") && heard.endsWith("{\"a\":\"猫\"}") && "Cookie: kakueki_4649=0f\r\n" in heard)
        assertEquals(200, found["status"])
        assertEquals("kakueki_4649=ab12", found["cookie"])
        assertEquals("""{"ok":"駅🐈"}""", pieces.joinToString(""))
    }

    @Test fun onlyAKakuekiCookieIsSent() {
        for (c in listOf("session=1", "kakueki_1=ab; other=2", "kakueki_1=ab\r\nX: 1")) assertFalse(c, "Cookie:" in ask(http("200 OK", "{}"), cookie = c).first)
    }

    @Test fun errorsKeepTheirWordsAndRedirectsArentFollowed() {
        val (_, found, pieces) = ask(http("409 Conflict", """{"error":"no"}"""))
        assertEquals(409, found["status"])
        assertEquals("""{"error":"no"}""", pieces.joinToString(""))
        val moved = ask(http("302 Found", "", "Location: https://elsewhere.example.com/x\r\n"), "GET /api/status").second
        assertEquals(302, moved["status"])
        assertEquals("https://elsewhere.example.com/x", moved["url"])
    }

    @Test fun piecesNeverSplitACharacter() {
        val text = "a" + "🐈".repeat(1_200_000)
        val pieces = ask(http("200 OK", text)).third
        assertEquals(3, pieces.size)
        for (p in pieces) assertFalse(p.last().isHighSurrogate())
        assertTrue(text == pieces.joinToString(""))
    }

    @Test fun tooMuchIsRefused() = assertEquals("other", ask(http("200 OK", "x".repeat(Join.MOST + 1))).second["failed"])

    @Test fun nothingElseIsCarried() {
        assertEquals(25, Join.CARRIED.size)
        for (other in listOf("GET /api/admin", "POST /api/status", "GET /api/status/", "GET /", "DELETE /api/export")) assertFalse(other in Join.CARRIED)
    }
}
