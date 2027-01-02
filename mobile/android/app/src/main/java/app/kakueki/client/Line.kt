package app.kakueki.client

import android.annotation.SuppressLint
import android.webkit.WebView
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature

/** A way for one server's own page to talk to the app. A frame inside the page can't use it, and neither can any other address. `script` gives the page something nicer than raw messages. */
class Line(private val server: Server, private val name: String, private val script: String) {
    fun attach(web: WebView, hear: (text: String, reply: (String) -> Unit) -> Unit) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return
        val from = setOf(server.url.trimEnd('/'))
        WebViewCompat.addWebMessageListener(web, name, from) { view, message, origin, top, reply ->
            if (top && server.owns("$origin/") && server.owns(view.url)) hear(message.data.orEmpty()) @SuppressLint("RequiresFeature") { runCatching { reply.postMessage(it) } } // the page may have gone
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) WebViewCompat.addDocumentStartJavaScript(web, script, from)
    }

    /** Web views from before late 2021 can't add a script early, so there it goes in as soon as the page begins. Without the listener above, it does nothing. */
    fun started(web: WebView) { if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) web.evaluateJavascript(script, null) }

    companion object { val works get() = WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) }
}
