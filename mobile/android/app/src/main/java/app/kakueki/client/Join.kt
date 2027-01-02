package app.kakueki.client

import android.webkit.WebView
import org.json.JSONObject
import java.io.IOException
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

/**
 * KakuekiJoin.ask: how the course inside reaches a server, for keeping progress the same on both. A page can't ask another address itself.
 * The rules are the ones in server/carrier.js. Only the app's own pages ever get this. Big bodies cross in pieces, and are never held whole here as text.
 */
class Join(private val app: MainActivity, private val quiet: () -> Boolean) {
    private val line = Line(Server.inside, "KakuekiCarrier", SCRIPT)
    private val bodies = HashMap<Int, MutableList<ByteArray>>()

    fun attach(web: WebView) = line.attach(web) { text, reply ->
        val (number, kind, rest) = text.split(' ', limit = 3).takeIf { it.size == 3 } ?: return@attach
        val id = number.toIntOrNull() ?: return@attach
        if (kind == "body") return@attach bodies.getOrPut(id, ::mutableListOf).let { b -> if (b.sumOf { it.size } <= MOST) b += rest.toByteArray() }
        val body = bodies.remove(id).orEmpty()
        val end = { answer: Map<String, Any?> -> reply("$id end ${JSONObject(answer)}") }
        val ask = runCatching { JSONObject(rest) }.getOrNull()
        when (ask?.opt("what")) {
            "can" -> end(mapOf("camera" to app.camera))
            "scan" -> app.scan(quiet()) { end(if (it.isEmpty()) emptyMap() else mapOf("text" to it)) }
            "remote" -> thread { val said = runCatching { Remote.answer(app, ask) }.getOrDefault(JSONObject()); web.post { reply("$id end $said") } }
            "call" -> call(web, ask, body, { reply("$id body $it") }, end)
            else -> reply("$id wrong ")
        }
    }

    fun started(web: WebView) = line.started(web)

    private fun call(web: WebView, ask: JSONObject, body: List<ByteArray>, piece: (String) -> Unit, end: (Map<String, Any?>) -> Unit) {
        val server = Server.of(ask.optString("url")) ?: return end(mapOf("failed" to "insecure"))
        val what = "${ask.optString("method")} ${ask.optString("path")}"
        if (what !in CARRIED || server.isDemo || body.sumOf { it.size } > MOST) return end(mapOf("failed" to "other"))
        val go = { near: Boolean ->
            val online = app.online
            thread {
                val cookie = if (ask.isNull("cookie")) "" else ask.optString("cookie")
                val send = { it: String -> web.post { piece(it) }; Unit }
                val found = (if (online) Remote.carry(app, ask.optString("url"), what, body, cookie, send) else null) ?: carry(server, what, body, cookie, online, send)
                web.post { end(found["failed"]?.let { mapOf("failed" to app.permits.why("$it", near, quiet = true)) } ?: found) }
            }
            Unit
        }
        // Only the first step of joining may bring up Android's question. Everything else happens by itself while somebody is studying.
        app.permits.reach(server, ask = what == STATUS, go)
    }

    companion object {
        const val MOST = 40_000_000
        private const val PIECE = 1_000_000
        private const val STATUS = "GET /api/status"
        val CARRIED = setOf(STATUS, "POST /api/salt", "POST /api/login", "POST /api/signup", "POST /api/recover", "POST /api/logout", "GET /api/export", "GET /api/join", "POST /api/join", "POST /api/join/device", "POST /api/sync", "POST /api/sync/course", "POST /api/sync/line", "GET /api/controls", "POST /api/controls/on", "POST /api/controls/open", "POST /api/controls/stricter", "POST /api/controls/need", "POST /api/controls/close", "GET /api/erase", "POST /api/erase", "POST /api/erase/withdraw", "POST /api/report", "GET /api/reports/mine", "POST /api/stamps/picture")
        private val COOKIE = Regex("kakueki_\\w+=[0-9a-f]+")

        /** One request, with no redirects followed and no cookie but the one given. The answer's text goes to `piece` as it arrives. */
        fun carry(server: Server, what: String, body: List<ByteArray>, cookie: String, online: Boolean, piece: (String) -> Unit): Map<String, Any?> {
            if (!online && !server.isHere) return mapOf("failed" to "offline")
            val (method, path) = what.split(' ')
            val at = URL(URL(server.url), path)
            val late = System.nanoTime() + 120_000_000_000
            val call = at.openConnection() as HttpURLConnection
            try {
                call.connectTimeout = 15_000
                call.readTimeout = 120_000
                call.instanceFollowRedirects = false
                call.useCaches = false
                call.requestMethod = method
                if (COOKIE.matches(cookie)) call.setRequestProperty("Cookie", cookie)
                if (method == "POST") {
                    val all = body.ifEmpty { listOf("{}".toByteArray()) }
                    call.doOutput = true
                    call.setRequestProperty("Content-Type", "application/json")
                    call.setFixedLengthStreamingMode(all.sumOf { it.size })
                    call.outputStream.use { out -> all.forEach(out::write) }
                }
                val status = call.responseCode
                if (!read(if (status >= 400) call.errorStream else call.inputStream, late, piece)) return mapOf("failed" to "other")
                val next = runCatching { URL(at, call.getHeaderField("Location") ?: "/").toString() }.getOrDefault(server.url)
                val kept = call.headerFields.filterKeys { it.equals("Set-Cookie", true) }.values.flatten().firstNotNullOfOrNull { COOKIE.matchAt(it, 0)?.value }
                return mapOf("status" to status, "url" to next, "cookie" to (kept ?: JSONObject.NULL))
            } catch (e: IOException) {
                return mapOf("failed" to Checker.why(e, at))
            } finally {
                call.disconnect()
            }
        }

        /** False if there's too much. A piece never ends between the two halves of a character, because a half can't cross. */
        fun read(from: InputStream?, late: Long, piece: (String) -> Unit): Boolean {
            val r = (from ?: return true).reader()
            val text = CharArray(PIECE)
            var n = 0
            var all = 0L
            while (true) {
                val more = r.read(text, n, PIECE - n)
                if (System.nanoTime() > late) throw IOException("too slow")
                if (more > 0) { n += more; all += more }
                if (all > MOST) return false
                if (more >= 0 && n < PIECE) continue
                val half = more >= 0 && text[n - 1].isHighSurrogate()
                if (n > 0) piece(String(text, 0, if (half) n - 1 else n))
                if (half) text[0] = text[n - 1]
                n = if (half) 1 else 0
                if (more < 0) return true
            }
        }

        private const val SCRIPT = """if (window === top && window.KakuekiCarrier && !window.KakuekiJoin) (() => {
            const app = KakuekiCarrier, waiting = new Map(); let n = 0;
            app.onmessage = e => {
                const [, id, kind, rest] = /^(\d+) (\w+) ([^]*)$/.exec(e.data), w = waiting.get(id); if (!w) return;
                if (kind === 'body') return void w.got.push(rest); waiting.delete(id);
                if (kind === 'wrong') return w.no(new TypeError('Kakueki can\'t use that.')); const a = JSON.parse(rest); if ('status' in a) a.body = w.got.join(''); w.yes(a);
            };
            const ask = wish => new Promise((yes, no) => {
                const id = String(++n), { body, ...rest } = wish, t = body == null ? '' : String(body); waiting.set(id, { yes, no, got: [] });
                for (let i = 0, j; i < t.length; i = j) { j = Math.min(i + $PIECE, t.length); if (j < t.length && /[\ud800-\udbff]/.test(t[j - 1])) j--; app.postMessage(id + ' body ' + t.slice(i, j)); }
                app.postMessage(id + ' ask ' + JSON.stringify(rest));
            });
            Object.defineProperty(window, 'KakuekiJoin', { value: Object.freeze({ ask }) });
        })()"""
    }
}
