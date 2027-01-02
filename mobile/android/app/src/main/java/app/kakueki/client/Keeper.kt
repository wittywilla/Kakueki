package app.kakueki.client

import android.app.backup.BackupAgent
import android.app.backup.BackupDataInput
import android.app.backup.BackupDataOutput
import android.app.backup.FullBackupDataOutput
import android.os.ParcelFileDescriptor
import java.io.File
import java.io.Reader
import java.io.Writer
import java.util.zip.GZIPInputStream
import java.util.zip.GZIPOutputStream

/**
 * A copy of the progress made on this device, for Android to back up (src/full/res/xml/backup.xml). It's what "Export my data" gives, compressed.
 * The web view's own database can't be backed up as it is: Android reads the files while the page may be changing them, and years of answers wouldn't fit in the 25 MB it allows.
 */
class Keeper(private val folder: File, private val spare: File) {
    private val copy = File(folder, "progress.json.gz")
    private var out: Writer? = null
    private var from: Reader? = null
    private var begun = 0L
    val exists get() = copy.exists()

    fun olderThan(time: Long) = copy.lastModified() < time

    /** Anything saved from now on may be missing from the copy, so this is its date. */
    fun begin() { begun = System.currentTimeMillis() }

    /** The copy arrives in pieces, and takes the old one's place only once it's whole. */
    fun put(piece: String) { (out ?: GZIPOutputStream(spare.outputStream()).writer().also { out = it }).write(piece) }

    fun done(whole: Boolean): Boolean {
        val closed = out != null && runCatching { out!!.close() }.isSuccess
        out = null
        return (whole && closed && synchronized(LOCK) { folder.mkdirs(); spare.setLastModified(begun); spare.renameTo(copy) }).also { spare.delete() }
    }

    /** The next piece of the copy, or nothing at the end. Throws if it's damaged. */
    fun next(): String {
        val r = from ?: GZIPInputStream(copy.inputStream()).reader().also { from = it }
        val piece = CharArray(PIECE)
        var n = 0
        while (n < PIECE) { val more = r.read(piece, n, PIECE - n); if (more < 0) break; n += more }
        if (n == 0) { r.close(); from = null }
        return String(piece, 0, n)
    }

    /** Keeps a copy that couldn't be read, so that the next one doesn't take its place. */
    fun setAside() { from?.close(); from = null; synchronized(LOCK) { copy.renameTo(File(folder, "unread.json.gz")) } }

    companion object {
        const val PIECE = 1_000_000
        val LOCK = Any()

        // Half of a pair can't cross between the page and the app, and a piece may end anywhere, so those characters are spelled out.
        const val SAVE = """(async () => { try { const r = await fetch('/api/export'); if (!r.ok) throw r.status; const t = (await r.text()).replace(/[\ud800-\udfff]/g, c => '\\u' + c.charCodeAt(0).toString(16));
            for (let i = 0; i < t.length; i += $PIECE) KakuekiKeeper.put(t.slice(i, i + $PIECE)); KakuekiKeeper.done(true); } catch { KakuekiKeeper.done(false); } })()"""
        const val BRING_BACK = """(async () => { try { let t = ''; for (let p; (p = KakuekiKeeper.next());) t += p; KakuekiKeeper.back((await fetch('/api/restore', { method: 'POST', body: JSON.stringify({ file: t }) })).ok); } catch { KakuekiKeeper.back(false); } })()"""
    }
}

/** Android's backup, made to wait while a new copy takes the old one's place. */
class ProgressAgent : BackupAgent() {
    override fun onFullBackup(data: FullBackupDataOutput) = synchronized(Keeper.LOCK) { super.onFullBackup(data) }
    override fun onBackup(old: ParcelFileDescriptor?, data: BackupDataOutput?, new: ParcelFileDescriptor?) {}
    override fun onRestore(data: BackupDataInput?, version: Int, new: ParcelFileDescriptor?) {}
}
