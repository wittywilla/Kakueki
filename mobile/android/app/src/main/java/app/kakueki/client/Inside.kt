package app.kakueki.client

import java.io.IOException
import java.io.InputStream
import java.net.URI

/** The whole course, from the files inside the full app (mobile/EDITIONS.md). Nothing here ever uses the network. */
class Inside(private val open: (String) -> InputStream) {
    class Answer(val status: Int, val why: String, more: Map<String, String> = emptyMap(), val type: String = "text/plain", val charset: String? = "utf-8", length: Long = 0, val body: InputStream = nothing()) {
        val headers = mapOf(
            "Content-Length" to "$length", "Cache-Control" to "no-cache",
            "Cross-Origin-Opener-Policy" to "same-origin", "Cross-Origin-Embedder-Policy" to "require-corp", "X-Content-Type-Options" to "nosniff",
        ) + more
    }

    fun answer(method: String, url: String, range: String?): Answer {
        if (!Server.inside.owns(url)) return refused()
        if (method != "GET" && method != "HEAD") return Answer(405, "Method Not Allowed", mapOf("Allow" to "GET, HEAD"))
        val path = path(url) ?: return Answer(404, "Not Found")
        val file = try { open(path) } catch (_: IOException) { return Answer(404, "Not Found") }
        val size = file.available().toLong() // an asset knows all of what's left
        val end = path.substringAfterLast('.')
        val (type, charset) = (TYPES[end] ?: "application/octet-stream").split("; charset=").let { it[0] to it.getOrNull(1) }
        val about = mapOf("Accept-Ranges" to "bytes") + if (end == "html") mapOf("Content-Security-Policy" to CSP) else emptyMap()
        val part = part(range, size)
        if (part != null && part.isEmpty()) return file.use { Answer(416, "Range Not Satisfiable", mapOf("Content-Range" to "bytes */$size")) }
        val length = if (part == null) size else part.last - part.first + 1
        val body = if (method == "HEAD") file.use { nothing() } else if (part == null) file else Part(file, part)
        return if (part == null) Answer(200, "OK", about, type, charset, length, body)
        else Answer(206, "Partial Content", about + ("Content-Range" to "bytes ${part.first}-${part.last}/$size"), type, charset, length, body)
    }

    /**
     * Some of a file's bytes, read from where they are. Android's web view reads the Range header too, and skips that far into whatever we give it, after asking
     * how long it is. So until the first read, this looks like a file that has everything up to the last byte asked for, and skipping to the first one costs nothing.
     */
    private class Part(private val file: InputStream, part: LongRange) : InputStream() {
        private var ahead = part.first
        private var left = part.last - part.first + 1

        init {
            var n = part.first
            while (n > 0) { val done = file.skip(n); if (done <= 0) break; n -= done }
        }

        override fun available() = (ahead + left).coerceAtMost(Int.MAX_VALUE.toLong()).toInt()

        override fun skip(n: Long): Long {
            if (n <= 0) return 0
            if (ahead > 0) return minOf(n, ahead).also { ahead -= it }
            return file.skip(minOf(n, left)).also { left -= it }
        }

        override fun read(): Int = ByteArray(1).let { if (read(it, 0, 1) < 1) -1 else it[0].toInt() and 255 }

        override fun read(to: ByteArray, at: Int, most: Int): Int {
            ahead = 0
            if (most == 0) return 0
            if (left == 0L) return -1
            return file.read(to, at, minOf(most.toLong(), left).toInt()).also { if (it > 0) left -= it }
        }

        override fun close() = file.close()
    }

    companion object {
        // The same as CSP and TYPES in server/index.js, and a few more types. A test compares them.
        const val CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
        val TYPES = mapOf(
            "html" to "text/html; charset=utf-8", "js" to "text/javascript; charset=utf-8", "css" to "text/css; charset=utf-8", "svg" to "image/svg+xml", "png" to "image/png", "woff2" to "font/woff2",
            "txt" to "text/plain; charset=utf-8", "mp3" to "audio/mpeg", "webmanifest" to "application/manifest+json", "json" to "application/json; charset=utf-8", "wasm" to "application/wasm",
        )

        private fun nothing(): InputStream = ByteArray(0).inputStream()
        fun refused() = Answer(403, "Forbidden")

        /** Where a file is inside the folder. Null for anywhere else. */
        fun path(url: String): String? {
            val path = runCatching { URI(url).path }.getOrNull() ?: return null
            if (path.isEmpty() || path == "/") return "index.html"
            val parts = path.removePrefix("/").split('/')
            return if (parts.any { it in listOf("", ".", "..") || '\\' in it || '\u0000' in it }) null else parts.joinToString("/")
        }

        /** The bytes a Range header asks for, empty if the file has none of them. Null means the whole file, which is also what HTTP gives a header that makes no sense. */
        fun part(header: String?, size: Long): LongRange? {
            val (from, to) = Regex("bytes=(\\d{0,18})-(\\d{0,18})").matchEntire(header?.trim().orEmpty())?.destructured ?: return null
            if (from.isEmpty()) return if (to.isEmpty()) null else maxOf(0, size - to.toLong())..<size
            val first = from.toLong()
            val last = if (to.isEmpty()) size - 1 else to.toLong()
            return if (last < first && to.isNotEmpty()) null else first..minOf(last, size - 1)
        }
    }
}
