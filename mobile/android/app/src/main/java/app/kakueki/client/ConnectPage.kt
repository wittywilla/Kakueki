package app.kakueki.client

import android.annotation.SuppressLint
import android.graphics.Color
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONObject
import kotlin.concurrent.thread

/** The first screen. It's a page inside the app (mobile/shared), and the only page that can ask the app to do things. */
@SuppressLint("SetJavaScriptEnabled")
class ConnectPage(private val app: MainActivity, private val server: Server?, private val why: String?) {
    val web = WebView(app).apply {
        setBackgroundColor(Color.TRANSPARENT)
        settings.javaScriptEnabled = true
        addJavascriptInterface(Bridge(), "KakuekiAndroid")
        webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true // nothing but our own page ever loads here
            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                if (view.isAttachedToWindow) app.window.decorView.post { app.choose(why) } // otherwise Android would close the whole app
                return true
            }
            override fun onPageFinished(view: WebView, url: String) = app.paint(app.getColor(R.color.night), app.getColor(R.color.night), 0xFF171930.toInt())
        }
        loadUrl("file:///android_asset/index.html")
    }

    private inner class Bridge {
        @JavascriptInterface
        fun post(message: String) {
            val ask = JSONObject(message)
            web.post { answer(ask.getInt("id"), ask.getString("what"), ask.optString("url")) }
        }
    }

    private fun reply(id: Int, answer: Map<String, Any>) {
        web.post { web.evaluateJavascript("kakuekiReply($id, ${JSONObject(answer)})", null) }
    }

    private fun answer(id: Int, what: String, url: String) {
        when (what) {
            "start" -> reply(id, mapOf("edition" to BuildConfig.EDITION, "inside" to FULL, "server" to server?.url.orEmpty(), "why" to why.orEmpty(), "camera" to app.camera, "needsHttps" to true))
            "check" -> {
                val at = Server.of(url) ?: return reply(id, mapOf("failed" to "insecure"))
                app.permits.reach(at) { near ->
                    val online = app.online
                    thread { Checker.check(at, online).let { found -> web.post { reply(id, found["failed"]?.let { mapOf("failed" to app.permits.why("$it", near)) } ?: found) } } }
                }
            }
            "open" -> Server.of(url)?.let(app::open)
            "inside" -> if (FULL) app.open(Server.inside)
            "demo" -> app.open(Server.demo)
            "browse" -> if (url.startsWith("https://")) app.browse(url)
            "scan" -> app.scan { reply(id, mapOf("text" to it)) }
        }
    }
}
