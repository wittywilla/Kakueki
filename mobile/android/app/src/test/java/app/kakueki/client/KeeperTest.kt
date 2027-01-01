package app.kakueki.client

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import java.io.IOException

/** The copy of progress that Android backs up. */
class KeeperTest {
    @get:Rule val temp = TemporaryFolder()
    private val folder by lazy { File(temp.root, "files/backup") }
    private val keeper by lazy { Keeper(folder, File(temp.root, "spare")) }
    private fun save(text: String) { text.chunked(7).forEach(keeper::put); assertTrue(keeper.done(true)) }
    private fun read() = generateSequence { keeper.next().ifEmpty { null } }.joinToString("")

    @Test fun comesBackAsItWas() {
        val long = "あ𠮟b".repeat(Keeper.PIECE)
        for (text in listOf("{\"a\":\"日本\"}", long)) { save(text); assertTrue(text == read()); assertTrue(text == read()) }
    }

    @Test fun onlyAWholeCopyTakesItsPlace() {
        save("old")
        keeper.put("half"); assertFalse(keeper.done(false))
        assertFalse("nothing arrived", keeper.done(true))
        assertEquals("old", read())
        assertEquals(listOf("progress.json.gz"), folder.list()!!.toList())
        save("new"); assertEquals("new", read())
    }

    @Test fun itsDateIsWhenItWasBegun() {
        keeper.begin()
        val begun = System.currentTimeMillis()
        Thread.sleep(20)
        save("a")
        assertTrue(keeper.olderThan(begun + 10)) // an answer that came meanwhile
        assertFalse(keeper.olderThan(begun - 1000))
    }

    @Test fun aDamagedCopyIsNoticedAndSetAside() {
        save("progress".repeat(1000))
        File(folder, "progress.json.gz").let { it.writeBytes(it.readBytes().dropLast(12).toByteArray()) }
        assertTrue(runCatching { read() }.exceptionOrNull() is IOException)
        keeper.setAside()
        assertFalse(keeper.exists)
        save("new")
        assertEquals(setOf("progress.json.gz", "unread.json.gz"), folder.list()!!.toSet())
    }

    @Test fun onlyTheCopyIsBackedUp() {
        for (name in listOf("backup", "backup_before_12")) {
            val rules = Regex("<(include|exclude)[^>]*>").findAll(File("src/full/res/xml/$name.xml").readText()).map { it.value }.toSet()
            assertEquals(name, setOf("<include domain=\"file\" path=\"backup/\" />"), rules)
        }
        assertTrue(File("src/main/AndroidManifest.xml").readText().contains("android:allowBackup=\"false\"")) // Lite's
    }
}
