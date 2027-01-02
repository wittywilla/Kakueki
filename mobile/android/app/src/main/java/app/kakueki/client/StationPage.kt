package app.kakueki.client

import android.annotation.SuppressLint
import android.app.Activity.RESULT_OK
import android.content.Intent
import android.content.res.AssetManager
import android.graphics.Color
import android.net.Uri
import android.net.http.SslError
import android.util.Base64
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.SslErrorHandler
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONArray
import java.io.File
import java.io.IOException
import java.io.OutputStream
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

/** Kakueki itself, from the files inside the app or from a server. Either can ask to change server, and only the first can ask for anything more: to save a file. */
@SuppressLint("SetJavaScriptEnabled")
class StationPage(private val app: MainActivity, private val server: Server) {
    private val inside = if (server === Server.inside) Inside { app.assets.open("inside/$it", AssetManager.ACCESS_RANDOM) } else null
    private var near = false // on the home network, which Android 17 guards
    private val device = Device(app, server) { near }
    private val join = if (inside != null) Join(app) { device.used } else null
    private var left = false // for the other screen, so anything that arrives late is ignored

    val web = WebView(app).apply {
        setBackgroundColor(app.getColor(R.color.night))
        settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowContentAccess = false
            setGeolocationEnabled(false)
            // client/stores.js reads the store, and client/app.js the last part.
            userAgentString += " KakuekiApp/${BuildConfig.VERSION_NAME} (${BuildConfig.STORE}) ${if (inside != null) "KakuekiInside" else "KakuekiClient"}/1${if (join != null && Line.works) " KakuekiJoin/1" else ""}"
            blockNetworkLoads = inside != null
        }
        if (mayKeep(server)) {
            addJavascriptInterface(Files(), "KakuekiFiles")
            addJavascriptInterface(Copies(), "KakuekiKeeper")
        }
        device.attach(this)
        join?.attach(this)
        CookieManager.getInstance().setAcceptThirdPartyCookies(this, false)
        webViewClient = Travel()
        webChromeClient = Asks()
        setDownloadListener { url, _, disposition, type, _ -> download(url, disposition, type) }
        app.watch(this, ::settle)
        addOnLayoutChangeListener { v, _, _, _, _, _, _, _, _ -> v.postDelayed(::colours, 350) } // turned, resized, or the keyboard came or went
        app.permits.reach(server) { if (!this@StationPage.left) { near = it; loadUrl(server.url); if (app.permits.isShut(near)) postDelayed({ if (!arrived) leave("timeout") }, 10_000) } } // Android says nothing when it keeps us out, and the web view would wait for minutes
    }

    private fun leave(why: String? = null) {
        if (left) return
        left = true
        web.post { keepCopy { app.choose(why?.let { app.permits.why(it, near) }) } } // not now: the web view is still in the middle of calling us
    }

    private fun settle() {
        colours()
        CookieManager.getInstance().flush() // Android can close the app without warning, and a sign-in should outlast that
    }

    // The colours at the top, middle and bottom of the page, for the strips behind the system bars.
    private fun colours() {
        if (left) return
        web.evaluateJavascript(
            """(() => { const at = e => { for (; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (/^rgb\(/.test(c)) return c.match(/\d+/g).map(Number); } return null; };
            const bar = y => { const e = document.elementFromPoint(innerWidth / 2, y); for (let b = e; b; b = b.parentElement) if (/fixed|sticky/.test(getComputedStyle(b).position)) return at(e); return null; };
            const body = at(document.body) || [43, 47, 82]; return [bar(1) || body, body, bar(innerHeight - 1) || body]; })()""",
        ) { found ->
            val c = runCatching { JSONArray(found).let { a -> List(3) { i -> a.getJSONArray(i).let { Color.rgb(it.getInt(0), it.getInt(1), it.getInt(2)) } } } }.getOrNull()
            if (c != null && !left) app.paint(if (server.isDemo) app.getColor(R.color.night) else c[0], c[1], c[2])
        }
    }

    private inner class Files {
        @JavascriptInterface
        fun save(name: String, text: String) { web.post { if (!left && server.owns(web.url)) app.keep(name, text) } }
    }

    // The copy for Android's backup. Saving it starts when the person leaves, and bringing it back happens once, on a device that has just been given one.
    private val keeper = Keeper(File(app.filesDir, "backup"), File(app.filesDir, "copy"))
    private val returning = inside != null && keeper.exists && !app.settled
    private var saving = false
    private var then: (() -> Unit)? = null
    private var arrived = false
    private var asked = false

    /** Makes a new copy if anything has changed since the last one. `next` always runs, and waits a few seconds at most. */
    fun keepCopy(next: () -> Unit = {}) {
        val data = File(app.dataDir, "app_webview/Default/IndexedDB/https_kakueki.invalid_0.indexeddb.leveldb").listFiles().orEmpty().filter { it.extension in listOf("log", "ldb") }.maxOfOrNull { it.lastModified() }
        if (inside == null || returning || !arrived || (data != null && !keeper.olderThan(data))) return next()
        then = next
        web.postDelayed(::carryOn, 5000)
        if (!saving) { saving = true; keeper.begin(); web.evaluateJavascript(Keeper.SAVE, null) }
    }

    private fun carryOn() { then?.also { then = null }?.invoke() }

    private inner class Copies {
        @JavascriptInterface
        fun put(piece: String) = keeper.put(piece)

        @JavascriptInterface
        fun done(whole: Boolean) { if (keeper.done(whole)) app.settled = true; web.post { saving = false; carryOn() } }

        @JavascriptInterface
        fun next() = keeper.next()

        @JavascriptInterface
        fun back(ok: Boolean) { web.post { if (!left && returning) returned(ok) } }
    }

    // Starts the page again from nothing, because it has already begun to welcome somebody new.
    private fun returned(ok: Boolean) {
        if (!ok) { keeper.setAside(); app.say(R.string.not_back) }
        app.settled = true
        left = true
        app.open(server)
    }

    private inner class Travel : WebViewClient() {
        // Every request from the course inside is answered here, so nothing is fetched. A server's page can't ask for the course's address at all.
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
            val url = request.url.toString()
            val a = when {
                request.url.scheme == "data" -> return null
                inside != null -> inside.answer(request.method, url, request.requestHeaders.entries.firstOrNull { it.key.equals("Range", true) }?.value)
                Server.inside.sharesHost(url) -> Inside.refused()
                else -> return null
            }
            return WebResourceResponse(a.type, a.charset, a.status, a.why, a.headers - "Content-Length", a.body) // the web view adds the length itself, and two would be read as "100, 100"
        }

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val url = request.url.toString()
            when {
                request.url.scheme == "kakueki-app" -> leave()
                server.owns(url) -> return false
                !request.isForMainFrame -> {}
                server.isDemo && server.sharesHost(url) -> leave() // the demo's own way out
                request.hasGesture() -> app.browse(url)
            }
            return true
        }

        override fun onPageStarted(view: WebView, url: String, icon: android.graphics.Bitmap?) {
            if (server.owns(url)) { device.started(view); join?.started(view) } else view.stopLoading()
        }

        override fun onPageCommitVisible(view: WebView, url: String) { if (!returning) { arrived = true; app.arrived() }; colours() }
        override fun onPageFinished(view: WebView, url: String) {
            view.postDelayed(::colours, 600)
            if (!returning || asked) return
            asked = true
            if (app.tryReturning()) { app.waitFor(R.string.returning); view.evaluateJavascript(Keeper.BRING_BACK, null) } else view.post { returned(false) }
        }
        override fun doUpdateVisitedHistory(view: WebView, url: String, again: Boolean) { app.steps(); view.postDelayed(::settle, 350) }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (!request.isForMainFrame) return
            leave(when (error.errorCode) {
                ERROR_HOST_LOOKUP -> if (app.online) "notfound" else "offline"
                ERROR_CONNECT -> if (app.online) "refused" else "offline"
                ERROR_FAILED_SSL_HANDSHAKE -> "tls"
                else -> if (app.online) "timeout" else "offline"
            })
        }

        override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) {
            if (request.isForMainFrame && response.statusCode in 502..504) leave("asleep")
        }

        // Never go on past a bad certificate.
        override fun onReceivedSslError(view: WebView, handler: SslErrorHandler, error: SslError) {
            handler.cancel()
            if (server.owns(error.url)) leave("cert")
        }

        // Android closes the page's process when memory runs low. Without this, the whole app would close too.
        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            if (!left) { left = true; app.window.decorView.post { app.open(server) } }
            return true
        }
    }

    private inner class Asks : WebChromeClient() {
        override fun onPermissionRequest(request: PermissionRequest) {
            if (!mayListen(server, request.origin.toString(), request.resources)) return request.deny()
            app.listen(quiet = device.used) { yes -> if (yes) request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) else request.deny() }
        }

        override fun onShowFileChooser(view: WebView, done: ValueCallback<Array<Uri>>, how: FileChooserParams): Boolean {
            if (!app.ask(how.createIntent()) { code, data -> done.onReceiveValue(FileChooserParams.parseResult(code, data)) }) done.onReceiveValue(null)
            return true
        }
    }

    // "Export my data", backups, and the recovery code, which is a data: address. Android asks where to put each one.
    private fun download(url: String, disposition: String?, type: String?) {
        val inside = url.startsWith("data:")
        if (!inside && !server.owns(url)) return
        val kind = type?.substringBefore(';')?.ifBlank { null } ?: "application/octet-stream"
        val name = if (inside) "kakueki-recovery-code.txt" else URLUtil.guessFileName(url, disposition, kind)
        app.ask(Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(kind).putExtra(Intent.EXTRA_TITLE, name)) { code, data ->
            val to = data?.data
            if (code != RESULT_OK || to == null) return@ask
            thread {
                val saved = runCatching { app.contentResolver.openOutputStream(to, "wt")!!.use { if (inside) it.write(unpack(url)) else fetch(url, it) } }.isSuccess
                app.runOnUiThread { app.say(if (saved) R.string.saved else R.string.not_saved) }
            }
        }
    }

    private fun fetch(url: String, to: OutputStream) {
        val call = URL(url).openConnection() as HttpURLConnection
        try {
            call.instanceFollowRedirects = false // the sign-in goes to the server and nowhere else
            call.connectTimeout = 10_000
            call.readTimeout = 60_000
            CookieManager.getInstance().getCookie(url)?.let { call.setRequestProperty("Cookie", it) }
            if (call.responseCode != 200) throw IOException("${call.responseCode}")
            call.inputStream.use { it.copyTo(to) }
        } finally {
            call.disconnect()
        }
    }

    companion object {
        /** Only the app's own course may save files. */
        fun mayKeep(server: Server) = server === Server.inside

        fun mayListen(server: Server, origin: String, wants: Array<String>) = server.owns(origin.trimEnd('/') + if (server.isDemo) "/demo/" else "/") && wants.contentEquals(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))

        fun unpack(url: String): ByteArray {
            val (head, body) = url.split(",", limit = 2)
            return if (head.endsWith(";base64")) Base64.decode(Uri.decode(body), Base64.DEFAULT) else Uri.decode(body).toByteArray()
        }
    }
}
