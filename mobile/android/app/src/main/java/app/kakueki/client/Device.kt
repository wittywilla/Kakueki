package app.kakueki.client

import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import android.webkit.WebView
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate

/**
 * window.kakuekiDevice: how client/permissions.js asks about permissions and reminders. In Lite, and in the full app with a server, that page is someone else's.
 * So only the connected server's own page can use it, never a frame inside it, and nothing it sends is trusted. The demo doesn't get it.
 */
class Device(private val app: MainActivity, private val server: Server, private val near: () -> Boolean) {
    /** Whether the page explains refusals itself. An older server's page doesn't, so the app has to. */
    var used = false
        private set

    fun attach(web: WebView) {
        if (server.isDemo || !WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return
        val from = setOf(server.url.trimEnd('/'))
        WebViewCompat.addWebMessageListener(web, "KakuekiDevice", from) { view, message, origin, top, reply ->
            if (!top || !server.owns("$origin/") || !server.owns(view.url)) return@addWebMessageListener
            val ask = runCatching { JSONObject(message.data!!.also { require(it.length < 1000) }) }.getOrNull() ?: return@addWebMessageListener
            fun answer(value: Any?) { runCatching { reply.postMessage(JSONObject().put("id", ask.opt("id")).put("value", value).toString()) } } // the page may have gone
            try { answer(ask.opt("what"), ask.opt("value"), ::answer) } catch (_: IllegalArgumentException) { reply.postMessage(JSONObject().put("id", ask.opt("id")).put("wrong", true).toString()) }
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) WebViewCompat.addDocumentStartJavaScript(web, SCRIPT, from)
    }

    /** Web views from before late 2021 can't add a script early, so there it goes in as soon as the page begins. Without the listener above, it does nothing. */
    fun started(web: WebView) { if (!server.isDemo && !WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) web.evaluateJavascript(SCRIPT, null) }

    private fun answer(what: Any?, value: Any?, reply: (Any?) -> Unit) {
        when (what) {
            "permissions" -> { used = true; reply(JSONObject(Permits.names.associateWith(::state))) }
            "ask" -> name(value).let { if (app.isInFront && state(it) == "ask") app.permits.ask(it, near(), reply) else reply(state(it)) }
            "openSettings" -> name(value).let { reply(app.isInFront && state(it) !in listOf("unneeded", "unavailable") && app.permits.openSettings(it)) }
            "setReminders" -> reply(remind(value as? JSONObject ?: wrong()))
            "studied" -> { Reminders.studied(app, Reminders.day(value, LocalDate.now()) ?: wrong()); reply(null) }
            else -> wrong()
        }
    }

    private fun wrong(): Nothing = throw IllegalArgumentException()
    private fun name(value: Any?) = Permits.names.find { it == value } ?: wrong()

    // Only the app's own pages lead to the scanner.
    private fun state(name: String) = if (name == Permits.CAMERA_ && server !== Server.inside) "unneeded" else app.permits.state(name, near())

    private fun remind(wish: JSONObject): JSONObject {
        val on = wish.opt("on") as? Boolean ?: wrong()
        val given = wish.has("time") || wish.has("days")
        val plan = Reminders.Plan.of(wish.opt("time"), (wish.opt("days") as? JSONArray)?.let { d -> List(d.length(), d::opt) })
        if (plan == null && (on || given)) wrong()
        val really = on && plan!!.days.isNotEmpty() && state(Permits.NOTIFICATIONS) == "granted"
        Reminders.set(app, plan.takeIf { really })
        return JSONObject().put("on", really).put("time", plan?.time).put("days", plan?.let { JSONArray(it.days) })
    }

    private companion object {
        const val SCRIPT = """if (window === top && window.KakuekiDevice && !window.kakuekiDevice) (() => {
            const app = KakuekiDevice, waiting = new Map(); let n = 0;
            app.onmessage = e => { const a = JSON.parse(e.data), w = waiting.get(a.id); waiting.delete(a.id); if (w) a.wrong ? w.no(new TypeError('Kakueki can\'t use that.')) : w.yes(a.value); };
            const call = (what, value) => new Promise((yes, no) => { waiting.set(++n, { yes, no }); app.postMessage(JSON.stringify({ id: n, what, value })); });
            Object.defineProperty(window, 'kakuekiDevice', { value: Object.freeze({ reminds: 'always', permissions: () => call('permissions'), ask: name => call('ask', name), openSettings: name => call('openSettings', name), setReminders: wish => call('setReminders', wish), studied: day => call('studied', day) }) });
        })()"""
    }
}
