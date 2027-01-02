package app.kakueki.client

import java.net.URI

/** The one server this app talks to, or the course inside the full app. Everything else opens in the browser. */
class Server private constructor(private val scheme: String, private val host: String, private val port: Int, private val path: String) {
    val url = "$scheme://${if (':' in host) "[$host]" else host}${if (port == usual(scheme)) "" else ":$port"}$path"
    val isDemo get() = url == DEMO

    fun owns(other: String?): Boolean {
        val u = parse(other) ?: return false
        return u.scheme.equals(scheme, true) && bare(u) == host && port(u) == port && u.rawUserInfo == null && (path == "/" || u.normalize().rawPath.orEmpty().startsWith(path))
    }

    /** Whether it's on the home network. A name such as kakueki.example.com can lead there too, so that one is looked up. */
    fun isNear(find: (String) -> List<String>) = !isHere(host) && (isHome(host) || runCatching { find(host) }.getOrDefault(emptyList()).any { isHome(it) && !isHere(it) })
    val isHere get() = isHere(host)
    private fun isHere(host: String) = host == "localhost" || host == "::1" || host.startsWith("127.")

    fun sharesHost(other: String?) = parse(other)?.let(::bare) == host

    companion object {
        const val DEMO = "https://kakueki.app/demo/"
        val demo = make(DEMO, "/demo/")!!

        /** Not a server at all, but the app's own files (Inside.kt). Progress is stored under this address, so it must never change. */
        val inside = make("https://kakueki.invalid/", "/")!!

        /** Null unless the address is https, or plain http on a home or private network. `isHome` in shared/address.js and Server.swift hold the same rule. */
        fun of(text: String?) = if (text == DEMO) demo else make(text, "/")?.takeIf { it.host != inside.host }

        private fun make(text: String?, path: String): Server? {
            val u = parse(text) ?: return null
            val scheme = u.scheme?.lowercase() ?: return null
            val host = bare(u) ?: return null
            if (u.rawUserInfo != null || !(scheme == "https" || (scheme == "http" && isHome(host)))) return null
            return Server(scheme, host, port(u), path)
        }

        fun isHome(host: String): Boolean {
            if (':' in host) return host == "::1" || Regex("^(f[cd][0-9a-f]{2}|fe[89ab][0-9a-f]):").containsMatchIn(host)
            val n = host.split('.').map { it.toIntOrNull() ?: -1 }
            if (n.size == 4 && n.all { it in 0..255 }) {
                return n[0] == 10 || n[0] == 127 || (n[0] == 172 && n[1] in 16..31) || (n[0] == 192 && n[1] == 168) || (n[0] == 169 && n[1] == 254) || (n[0] == 100 && n[1] in 64..127)
            }
            return host == "localhost" || host.endsWith(".local") || '.' !in host
        }

        private fun parse(text: String?) = text?.let { runCatching { URI(it) }.getOrNull() }
        private fun bare(u: URI) = u.host?.trim('[', ']')?.lowercase()?.ifEmpty { null }
        private fun usual(scheme: String?) = if (scheme.equals("http", true)) 80 else 443
        private fun port(u: URI) = if (u.port == -1) usual(u.scheme) else u.port
    }
}
