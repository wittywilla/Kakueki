package app.kakueki.client

import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.content.res.Configuration
import android.graphics.Color
import android.net.ConnectivityManager
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.webkit.CookieManager
import android.webkit.MimeTypeMap
import android.webkit.WebView
import android.widget.Button
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts.StartActivityForResult
import androidx.core.content.edit
import androidx.core.graphics.ColorUtils
import androidx.core.net.toUri
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.journeyapps.barcodescanner.ScanContract
import com.journeyapps.barcodescanner.ScanOptions
import java.io.File
import kotlin.concurrent.thread

/** The full app has the whole course inside. Kakueki Lite always needs a server. */
const val FULL = BuildConfig.EDITION == "full"

/** Shows the course inside the app, a server, or the screen for choosing one. Each has a web view of its own, which decides what it may ask the app for. */
class MainActivity : ComponentActivity() {
    private lateinit var root: FrameLayout
    private lateinit var content: LinearLayout
    private lateinit var top: View
    private lateinit var bottom: View
    private var web: WebView? = null
    private var station: StationPage? = null
    private var waiting: View? = null
    private var choosing = false
    private var stepsBack = false
    private var above = Color.BLACK // the colours behind the system bars
    private var below = Color.BLACK
    private var look: (() -> Unit)? = null

    private val saved by lazy { getSharedPreferences("kakueki", MODE_PRIVATE) }
    var server: Server?
        get() = Server.of(saved.getString("server", null))
        private set(value) = saved.edit { putString("server", value?.url) }

    /** What to show when nobody has asked for anything else. Null means it's time to choose. */
    private val home get() = server ?: Server.inside.takeIf { FULL }

    // These stay on this device. A backup brings back the copy of the progress without them, and that's how we know it's new here.
    var settled: Boolean
        get() = saved.getBoolean("settled", false)
        set(value) = saved.edit { putBoolean("settled", value) }

    /** Counts first, in case bringing progress back is what makes Android close the app. */
    fun tryReturning(): Boolean {
        val tries = saved.getInt("tries", 0)
        saved.edit(commit = true) { putInt("tries", tries + 1) }
        return tries < 5
    }

    val permits = Permits(this) { saved }
    val isInFront get() = inFront

    private val back = object : OnBackPressedCallback(false) {
        override fun handleOnBackPressed() {
            if (!stepsBack) moveTaskToBack(true) // what Android 12 and later do by themselves. Closing now would cut off the copy that onStop makes.
            else if (choosing) home?.let(::open)
            else web?.goBack()
            steps()
        }
    }

    // Answers from other screens. Each is asked for by one page at a time.
    private var onScan: ((String) -> Unit)? = null
    private var onResult: ((Int, Intent?) -> Unit)? = null
    private val scanner = registerForActivityResult(ScanContract()) { onScan?.invoke(it.contents.orEmpty()); onScan = null }
    private val asker = registerForActivityResult(StartActivityForResult()) { r -> onResult?.also { onResult = null }?.invoke(r.resultCode, r.data) }

    // The text waits in a file, because Android may close us while the person is choosing where to put it.
    private val kept by lazy { File(cacheDir, "keep") }
    private val keeper = registerForActivityResult(StartActivityForResult()) { r ->
        val to = r.data?.data
        if (r.resultCode != RESULT_OK || to == null) kept.delete()
        else thread {
            val saved = runCatching { contentResolver.openOutputStream(to, "wt")!!.use { out -> kept.inputStream().use { it.copyTo(out) } } }.isSuccess
            kept.delete()
            runOnUiThread { say(if (saved) R.string.saved else R.string.not_kept) }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        // Whenever the theme changes, Android asks again whether the bars need light icons. That depends on the page behind them, not on the theme.
        enableEdgeToEdge(SystemBarStyle.auto(Color.TRANSPARENT, Color.TRANSPARENT) { isDark(above) }, SystemBarStyle.auto(Color.TRANSPARENT, Color.TRANSPARENT) { isDark(below) })
        super.onCreate(savedInstanceState)
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true)
        root = FrameLayout(this)
        content = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        top = View(this)
        bottom = View(this)
        root.addView(top, FrameLayout.LayoutParams(MATCH_PARENT, 0, Gravity.TOP))
        root.addView(bottom, FrameLayout.LayoutParams(MATCH_PARENT, 0, Gravity.BOTTOM))
        root.addView(content, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        setContentView(root)
        if (Build.VERSION.SDK_INT >= 29) window.isNavigationBarContrastEnforced = false
        // The page sits between the system bars, cutouts and keyboard, and the strips behind those take the page's colours. Older web views don't tell pages about the bars.
        ViewCompat.setOnApplyWindowInsetsListener(root) { _, all ->
            val bars = all.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val keys = all.getInsets(WindowInsetsCompat.Type.ime())
            content.setPadding(bars.left, bars.top, bars.right, maxOf(bars.bottom, keys.bottom))
            top.layoutParams = top.layoutParams.apply { height = bars.top }
            bottom.layoutParams = bottom.layoutParams.apply { height = bars.bottom }
            WindowInsetsCompat.CONSUMED
        }
        onBackPressedDispatcher.addCallback(this, back)
        Reminders.schedule(this) // they're gone if the app was force-stopped
        val here = home
        // When Android brings us back after closing us, the shortcut that started us is old news.
        if (here != null && (intent.action != CHANGE || savedInstanceState != null)) open(here) else choose()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (intent.action == CHANGE) choose()
    }

    // The page may be about to change its colours.
    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        look?.let { root.postDelayed(it, 350) }
    }

    // The connection to a server from away lasts only while the app is on the screen.
    override fun onStart() {
        super.onStart()
        Remote.open(applicationContext)
    }

    override fun onResume() {
        super.onResume()
        inFront = true
        Reminders.hush(this)
    }

    override fun onPause() {
        inFront = false
        super.onPause()
    }

    override fun onStop() {
        super.onStop()
        Remote.close(applicationContext)
        station?.keepCopy()
        CookieManager.getInstance().flush() // so a sign-in lasts even if Android closes the app straight away
    }

    override fun onDestroy() {
        clear()
        super.onDestroy()
    }

    fun open(next: Server) {
        if (home?.url != next.url) Reminders.set(this, null) // they belong to the page that set them, and it sets them again when it's back
        server = next.takeIf { it !== Server.inside }
        choosing = false
        clear()
        if (next.isDemo) {
            // The demo has a way back of its own, but this one is easier to see.
            val button = Button(this).apply {
                setText(R.string.connect)
                isAllCaps = false
                setTextColor(Color.BLACK)
                backgroundTintList = ColorStateList.valueOf(getColor(R.color.lamp))
                setOnClickListener { choose() }
            }
            val band = FrameLayout(this).apply { setBackgroundColor(getColor(R.color.night)); addView(button, FrameLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT, Gravity.CENTER)) }
            content.addView(band, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
        }
        show(StationPage(this, next).also { station = it }.web)
        val dp = resources.displayMetrics.density
        waiting = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(getColor(R.color.night))
            addView(ImageView(context).apply { setImageResource(R.drawable.ic_train) }, (200 * dp).toInt(), (200 * dp).toInt())
            addView(ProgressBar(context), (40 * dp).toInt(), (40 * dp).toInt())
            root.addView(this, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        }
    }

    /** `why` is the reason the server couldn't be reached, if that's what brought us here. */
    fun choose(why: String? = null) {
        choosing = true
        clear()
        show(ConnectPage(this, server, why).web)
        steps(why == null && home != null)
    }

    private fun show(next: WebView) {
        web = next
        content.addView(next, LinearLayout.LayoutParams(MATCH_PARENT, 0, 1f))
        paint(getColor(R.color.night), getColor(R.color.night), getColor(R.color.night))
        next.requestFocus()
        steps()
    }

    private fun clear() {
        arrived()
        content.removeAllViews()
        look = null
        web?.destroy()
        web = null
        station = null
    }

    /** The page is there, so the train can go. */
    fun arrived() {
        waiting?.let(root::removeView)
        waiting = null
    }

    /** Says what the train is waiting for. */
    fun waitFor(text: Int) {
        (waiting as? LinearLayout)?.addView(TextView(this).apply {
            setText(text)
            textSize = 18f
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE)
            val edge = (24 * resources.displayMetrics.density).toInt()
            setPadding(edge, edge, edge, edge)
            accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
        })
    }

    /** Whether the back button has anywhere to go inside the app. */
    fun steps(can: Boolean = if (choosing) stepsBack else web?.canGoBack() == true) {
        stepsBack = can
        back.isEnabled = can || Build.VERSION.SDK_INT < 31
    }

    private fun isDark(colour: Int) = ColorUtils.calculateLuminance(colour) <= 0.4

    fun paint(above: Int, sides: Int, below: Int) {
        this.above = above
        this.below = below
        top.setBackgroundColor(above)
        root.setBackgroundColor(sides)
        bottom.setBackgroundColor(below)
        WindowCompat.getInsetsController(window, root).apply {
            isAppearanceLightStatusBars = !isDark(above)
            isAppearanceLightNavigationBars = !isDark(below)
        }
    }

    // What the two pages need from Android.

    val online get() = getSystemService(ConnectivityManager::class.java).activeNetwork != null
    val camera get() = packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)

    fun browse(url: String) {
        if (url.toUri().scheme?.lowercase() !in listOf("https", "http", "mailto")) return
        runCatching { startActivity(Intent(Intent.ACTION_VIEW, url.toUri()).addCategory(Intent.CATEGORY_BROWSABLE)) }.onFailure { say(R.string.no_app) }
    }

    fun scan(quiet: Boolean = false, done: (String) -> Unit) = allow(Permits.CAMERA_, R.string.no_camera.takeIf { !quiet }) { yes ->
        if (!yes) return@allow done("")
        onScan = done
        scanner.launch(ScanOptions().setCaptureActivity(ScanActivity::class.java).setDesiredBarcodeFormats(ScanOptions.QR_CODE).setBeepEnabled(false).setOrientationLocked(false).setPrompt(getString(R.string.scan)))
    }

    fun listen(quiet: Boolean, done: (Boolean) -> Unit) = allow(Permits.MICROPHONE, R.string.no_microphone.takeIf { !quiet }, done)

    /** Asks if Android still lets us. If it doesn't, `text` says what to do about it. */
    private fun allow(name: String, text: Int?, done: (Boolean) -> Unit) {
        val before = permits.state(name)
        permits.ask(name) { now ->
            if (before == "denied" && now == "denied" && text != null) permits.explain(text, name)
            done(now == "granted")
        }
    }

    /** False if no app can answer. */
    fun ask(intent: Intent, done: (Int, Intent?) -> Unit): Boolean {
        onResult?.invoke(RESULT_CANCELED, null)
        onResult = done
        return runCatching { asker.launch(intent) }.onFailure { onResult = null; say(R.string.no_app) }.isSuccess
    }

    /** Asks where to save a file, and puts it there. */
    fun keep(name: String, text: String) {
        val type = MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substringAfterLast('.', "").lowercase()) ?: "application/octet-stream"
        val ask = Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, name.substringAfterLast('/'))
        if (runCatching { kept.writeText(text) }.isFailure) return say(R.string.not_kept)
        runCatching { keeper.launch(ask) }.onFailure { kept.delete(); say(R.string.no_app) }
    }

    fun say(text: Int) = Toast.makeText(this, text, Toast.LENGTH_LONG).show()

    /** Runs on every touch, a moment later, because changing the theme doesn't tell anyone. */
    fun watch(web: WebView, look: () -> Unit) {
        this.look = look
        @Suppress("ClickableViewAccessibility")
        web.setOnTouchListener { v, e -> if (e.action == MotionEvent.ACTION_UP) v.postDelayed(look, 350); false }
    }

    companion object {
        private const val CHANGE = "app.kakueki.client.CHANGE_SERVER"

        /** A reminder isn't needed while Kakueki is on the screen. */
        var inFront = false
            private set
    }
}
