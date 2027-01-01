package app.kakueki.client

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.io.FileNotFoundException
import java.io.InputStream

/** What the course inside the full app answers, and who may ask. */
class InsideTest {
    private val voice = ByteArray(1000) { (it % 251).toByte() }
    private val files = mapOf("index.html" to "<p>", "app.js" to "1", "local/course.json" to "{}", "fonts/a b.woff2" to "f", "listening/runtime.wasm" to "w", "README" to "r").mapValues { it.value.toByteArray() } + ("voice.bin" to voice)
    private val asked = mutableListOf<String>()
    private val inside = Inside { asked += it; files[it]?.inputStream() ?: throw FileNotFoundException(it) }
    private fun get(path: String, range: String? = null, method: String = "GET") = inside.answer(method, "https://kakueki.invalid$path", range)

    @Test fun everyFileHasItsType() {
        for ((path, type) in mapOf("/" to "text/html", "" to "text/html", "/index.html?a=b#c" to "text/html", "/app.js" to "text/javascript", "/local/course.json" to "application/json", "/fonts/a%20b.woff2" to "font/woff2", "/listening/runtime.wasm" to "application/wasm", "/voice.bin" to "application/octet-stream", "/README" to "application/octet-stream")) {
            val a = get(path)
            assertEquals(path, "200 $type", "${a.status} ${a.type}")
            assertEquals("same-origin", a.headers["Cross-Origin-Opener-Policy"])
            assertEquals("require-corp", a.headers["Cross-Origin-Embedder-Policy"])
            assertEquals("nosniff", a.headers["X-Content-Type-Options"])
            assertEquals(path, if (type == "text/html") Inside.CSP else null, a.headers["Content-Security-Policy"])
        }
        assertEquals("utf-8", get("/app.js").charset)
        assertNull(get("/voice.bin").charset)
    }

    @Test fun theRulesAreTheServersOwn() {
        val server = File("../../../server/index.js").readText()
        assertTrue(server.contains("const CSP = \"${Inside.CSP}\";"))
        val types = Regex("'\\.(\\w+)': '([^']+)'").findAll(server.substringAfter("const TYPES = {").substringBefore("};")).toList()
        assertTrue(types.size > 5)
        for (m in types) assertEquals(m.groupValues[2], Inside.TYPES[m.groupValues[1]])
    }

    @Test fun nothingOutsideTheFolder() {
        for (path in listOf("/nope.js", "/local", "/local/", "//app.js", "/./app.js", "/../index.html", "/local/../app.js", "/%2e%2e/index.html", "/local%2f..%2fapp.js", "/..%5capp.js", "/app.js%00")) assertEquals(path, 404, get(path).status)
        assertTrue(asked.toString(), asked.all { it == "nope.js" || it == "local" })
        asked.clear()
        for (url in listOf("https://kakueki.app/app.js", "http://kakueki.invalid/app.js", "https://kakueki.invalid:8443/app.js", "https://a.kakueki.invalid/app.js", "https://x@kakueki.invalid/app.js", "https://kakueki.invalid.evil.example/", "file:///android_asset/index.html", "blob:https://kakueki.invalid/1", "https://kakueki.invalid/%zz", "")) assertEquals(url, 403, inside.answer("GET", url, null).status)
        assertEquals(405, get("/app.js", method = "POST").status)
        assertTrue(asked.isEmpty())
    }

    @Test fun onlyTheBytesAskedFor() {
        for ((range, want) in mapOf("bytes=0-0" to 0..0, "bytes=10-19" to 10..19, "bytes=990-" to 990..999, "bytes=990-5000" to 990..999, "bytes=-5" to 995..999, "bytes=-5000" to 0..999)) {
            // Android's web view skips to the first byte itself, and a web view that didn't should get the same.
            for (skips in listOf(true, false)) {
                val a = get("/voice.bin", range)
                assertEquals("$range 206 bytes ${want.first}-${want.last}/1000 ${want.count()}", "$range ${a.status} ${a.headers["Content-Range"]} ${a.headers["Content-Length"]}")
                assertEquals(want.last + 1, a.body.available())
                if (skips) skip(a.body, want.first)
                assertTrue("$range $skips", a.body.readBytes().contentEquals(voice.sliceArray(want)))
            }
        }
        for (range in listOf(null, "", "bytes=", "bytes=-", "bytes=9-3", "bytes=0-1,5-6", "chunks=0-1", "bytes=a-b", "bytes=99999999999999999999-")) assertEquals(range, "200 null 1000", get("/voice.bin", range).let { "${it.status} ${it.headers["Content-Range"]} ${it.body.readBytes().size}" })
        for (range in listOf("bytes=1000-", "bytes=5000-6000", "bytes=-0")) assertEquals(range, "416 bytes */1000", get("/voice.bin", range).let { "${it.status} ${it.headers["Content-Range"]}" })
        assertEquals("200 1000 0", get("/voice.bin", method = "HEAD").let { "${it.status} ${it.headers["Content-Length"]} ${it.body.readBytes().size}" })
    }

    @Test fun aHugeFileIsReadFromWhereItIs() {
        var read = 0L
        val huge = object : InputStream() {
            var at = 0L
            override fun available() = (400_000_000 - at).toInt()
            override fun skip(n: Long) = minOf(n, 150_000_000).also { at += it } // in several goes, as a stream may
            override fun read() = error("one at a time")
            override fun read(to: ByteArray, from: Int, most: Int): Int { val n = minOf(most, available()); if (n == 0) return -1; to.fill((at / 1_000_000).toByte(), from, from + n); at += n; read += n; return n }
        }
        val a = Inside { huge }.answer("GET", "https://kakueki.invalid/voice.bin", "bytes=399000000-399000099")
        skip(a.body, 399_000_000)
        assertTrue(a.body.readBytes().let { b -> b.size == 100 && b.all { it == 399.toByte() } })
        assertEquals(100, read)
    }

    private fun skip(s: InputStream, n: Int) { var left = n.toLong(); while (left > 0) left -= s.skip(left).also { assertTrue(it > 0) } }

    @Test fun onlyTheCourseInsideMaySaveFiles() {
        assertTrue(StationPage.mayKeep(Server.inside))
        assertSame(Server.demo, Server.of(Server.DEMO))
        for (url in listOf(Server.DEMO, "https://kakueki.example.com/", "http://192.168.1.20:4649/", "https://kakueki.invalid.example.com/")) assertFalse(url, StationPage.mayKeep(Server.of(url)!!))
        for (url in listOf("https://kakueki.invalid/", "https://KAKUEKI.invalid", "https://kakueki.invalid:8443/", "https://kakueki.invalid/demo/")) assertNull(url, Server.of(url)) // nobody can type their way to it
    }

    @Test fun theMicrophoneWorksInsideToo() {
        val listen = arrayOf(android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE)
        assertTrue(StationPage.mayListen(Server.inside, "https://kakueki.invalid/", listen))
        assertFalse(StationPage.mayListen(Server.inside, "https://evil.example/", listen))
    }
}
