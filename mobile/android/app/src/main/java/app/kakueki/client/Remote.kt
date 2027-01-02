package app.kakueki.client

import android.content.Context
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.InputStream
import java.net.URL
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import kotlin.concurrent.thread

/**
 * Reaches the server someone joined when they're away from home, straight from this device to theirs. remote/src/talk.rs does the connecting.
 * Only builds made after mobile/tools/remote.sh have it. In every other build the page hears that this app can't, so it never offers it.
 */
object Remote {
    private val here = runCatching { System.loadLibrary("kakueki_remote") }.isSuccess
    private val turn = Any() // opening and closing wait for each other, and a request waits for both

    /** Waits for the answer, so never on the main thread. */
    @JvmStatic private external fun tell(head: ByteArray, body: ByteArray): ByteArray?

    private class Said(val head: JSONObject, val body: InputStream)
    private fun tell(app: Context, what: String, more: Map<String, Any?> = emptyMap(), body: ByteArray = ByteArray(0)): Said {
        val all = tell(JSONObject(more + mapOf("do" to what, "dir" to folder(app).path)).toString().toByteArray(), body) ?: ByteArray(0)
        val end = all.indexOf('\n'.code.toByte())
        return if (end < 0) Said(JSONObject(), ByteArrayInputStream(all, 0, 0)) else Said(JSONObject(String(all, 0, end)), ByteArrayInputStream(all, end + 1, all.size - end - 1))
    }

    // Not in any backup: on another device it would be somebody else's permission.
    private fun folder(app: Context) = File(app.noBackupFilesDir, "away").apply { mkdirs() }

    /** This device's key, in a file that only Android's own key store can open. */
    private fun key(app: Context): String? = runCatching {
        val file = File(folder(app), "key")
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val lock = store.getKey(NAME, null) as SecretKey? ?: KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").run {
            init(KeyGenParameterSpec.Builder(NAME, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build())
            file.delete() // it was locked with a key that's gone
            generateKey()
        }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        if (file.exists()) {
            val kept = file.readBytes()
            cipher.init(Cipher.DECRYPT_MODE, lock, GCMParameterSpec(128, kept, 0, 12))
            return String(cipher.doFinal(kept, 12, kept.size - 12))
        }
        val new = tell(app, "key").head.getString("key")
        cipher.init(Cipher.ENCRYPT_MODE, lock)
        val part = File(file.path + ".new").apply { writeBytes(cipher.iv + cipher.doFinal(new.toByteArray())) }
        check(part.renameTo(file))
        new
    }.getOrNull()

    private fun connect(app: Context) {
        if (!tell(app, "state").head.isNull("server")) key(app)?.let { tell(app, "open", mapOf("key" to it)) }
    }
    fun open(app: Context) { if (here) thread { synchronized(turn) { connect(app) } } }
    fun close(app: Context) { if (here) thread { synchronized(turn) { tell(app, "close") } } }

    /** { server } remembers one that has just approved this device, and null forgets it. Without either, it only says how things are. */
    fun answer(app: Context, ask: JSONObject): JSONObject = if (!here) JSONObject() else synchronized(turn) {
        val key = key(app) ?: return JSONObject()
        val id = tell(app, "id", mapOf("key" to key)).head.optString("id").ifEmpty { return JSONObject() }
        if (ask.has("server")) {
            if (ask.isNull("server")) tell(app, "forget") else {
                val said = tell(app, "remember", mapOf("server" to ask.getJSONObject("server"))).head
                if (said.has("error")) return said
                connect(app)
            }
        }
        tell(app, "state").head.put("id", id).put("name", Build.MODEL)
    }

    /** Null if it was never sent, so the ordinary way is next. */
    fun carry(app: Context, url: String, what: String, body: List<ByteArray>, cookie: String, piece: (String) -> Unit): Map<String, Any?>? {
        if (!here) return null
        synchronized(turn) {}
        val (method, path) = what.split(' ')
        val all = if (method == "GET") ByteArray(0) else if (body.isEmpty()) "{}".toByteArray() else ByteArray(body.sumOf { it.size }).also { to -> var at = 0; for (b in body) { b.copyInto(to, at); at += b.size } }
        val said = tell(app, "ask", mapOf("url" to url, "method" to method, "path" to path, "cookie" to cookie.ifEmpty { null }, "wait" to 120_000), all)
        val failed = said.head.optString("failed")
        if (failed == "away" || (failed.isEmpty() && !said.head.has("status"))) return null
        if (failed.isNotEmpty()) return mapOf("failed" to failed)
        if (!Join.read(said.body, Long.MAX_VALUE, piece)) return mapOf("failed" to "other")
        val next = runCatching { URL(URL(url), if (said.head.isNull("location")) "/" else said.head.getString("location")).toString() }.getOrDefault(url)
        return mapOf("status" to said.head.getInt("status"), "url" to next, "cookie" to said.head.opt("cookie"))
    }

    private const val NAME = "kakueki-remote"
}
