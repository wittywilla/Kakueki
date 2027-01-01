package app.kakueki.client

import java.io.IOException
import java.net.ConnectException
import java.net.HttpURLConnection
import java.net.InetSocketAddress
import java.net.NoRouteToHostException
import java.net.Socket
import java.net.URL
import java.net.UnknownHostException
import java.security.cert.CertPathValidatorException
import java.security.cert.CertificateException
import javax.net.ssl.SSLException
import javax.net.ssl.SSLPeerUnverifiedException

/** Asks an address for /api/status and passes on whatever it says. The page decides whether that's Kakueki. */
object Checker {
    fun check(server: Server, online: Boolean): Map<String, Any> {
        if (!online && !server.sharesHost("http://localhost/") && !server.sharesHost("http://127.0.0.1/")) return mapOf("failed" to "offline")
        var at = server.url + "api/status"
        try {
            // Redirects are followed by hand, so that one can't lead to an address the app wouldn't open itself.
            repeat(5) {
                if (Server.of(at) == null) return mapOf("failed" to "insecure")
                val call = URL(at).openConnection() as HttpURLConnection
                try {
                    call.connectTimeout = 7000
                    call.readTimeout = 7000
                    call.instanceFollowRedirects = false
                    call.useCaches = false
                    val status = call.responseCode
                    val next = call.getHeaderField("Location")
                    if (status in 300..399 && next != null) at = URL(URL(at), next).toString()
                    else return mapOf("status" to status, "url" to at, "body" to text(call, status))
                } finally {
                    call.disconnect()
                }
            }
            return mapOf("failed" to "other")
        } catch (e: IOException) {
            return mapOf("failed" to if (e is ConnectException) knock(URL(at)) else why(e))
        }
    }

    /** Android's http client doesn't say whether it was turned away or nobody was there, so this tries the door once more. */
    private fun knock(at: URL) = try {
        Socket().use { it.connect(InetSocketAddress(at.host.trim('[', ']'), if (at.port == -1) at.defaultPort else at.port), 4000) }
        "timeout"
    } catch (e: IOException) {
        why(e)
    }

    private fun text(call: HttpURLConnection, status: Int): String {
        val from = (if (status >= 400) call.errorStream else call.inputStream) ?: return ""
        val body = CharArray(20_000)
        var n = 0
        from.reader().use { r -> while (n < body.size) { val more = r.read(body, n, body.size - n); if (more < 0) break; n += more } }
        return String(body, 0, n)
    }

    /** One of the reasons that shared/address.js has words for. */
    fun why(e: Throwable): String {
        val causes = generateSequence(e) { it.cause }.take(8).toList()
        return when {
            causes.any { it is CertificateException || it is CertPathValidatorException || it is SSLPeerUnverifiedException } -> "cert"
            causes.any { it is SSLException } -> "tls"
            causes.any { it is UnknownHostException } -> "notfound"
            causes.any { it is NoRouteToHostException } -> "timeout"
            causes.any { it is ConnectException } -> if (causes.any { "ECONNREFUSED" in it.message.orEmpty() || "refused" in it.message.orEmpty() }) "refused" else "timeout"
            else -> "timeout"
        }
    }
}
