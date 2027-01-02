import javax.inject.Inject

plugins { id("com.android.application") }

// Google Play takes 200 MB at most in the app itself, so there the big files travel beside it: ./gradlew -PassetPack bundleFullGoogleRelease
// A pack would go into every variant, so that switch turns off all the others. Without it, every build of the full app is one file with everything inside.
val assetPack = providers.gradleProperty("assetPack").isPresent
val big = listOf("voice.bin", "listening/**")

val target = providers.gradleProperty("target").map(String::toInt).getOrElse(36)

android {
    namespace = "app.kakueki.client"
    compileSdk { version = release(37) }

    defaultConfig {
        minSdk = 26
        // From 37, Android asks people before an app can reach their home network. The app is ready for that (Permits.kt), and -Ptarget=37 builds one to try.
        targetSdk = target
        versionCode = 2
        versionName = "0.1.1"
    }

    // Two apps (mobile/EDITIONS.md): one with the whole course inside, and a small one for people who have a server. The code is the same.
    flavorDimensions += "edition"
    productFlavors {
        for ((edition, id, name) in listOf(Triple("full", "app.kakueki", "Kakueki"), Triple("lite", "app.kakueki.client", "Kakueki Lite"))) create(edition) {
            dimension = "edition"; applicationId = id; manifestPlaceholders["name"] = name; buildConfigField("String", "EDITION", "\"$edition\"")
        }
    }

    // Each comes twice: Google Play has its own rules about donations, so each build says where it came from. client/stores.js reads it.
    flavorDimensions += "store"
    productFlavors {
        for (store in listOf("github", "google")) create(store) { dimension = "store"; buildConfigField("String", "STORE", "\"$store\"") }
    }

    androidResources { noCompress += listOf("bin", "onnx", "wasm") } // so they can be read from any position
    if (assetPack) assetPacks += ":big"
    buildFeatures { buildConfig = true }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    sourceSets["main"].assets.directories += "../../shared"
    sourceSets["full"].jniLibs.directories += "../../build/remote/jniLibs" // only there after mobile/tools/remote.sh android
    dependenciesInfo { includeInApk = false } // that block is encrypted for Google, so nobody else can check it
    lint { warningsAsErrors = true; disable += listOf("GradleDependency", "AndroidGradlePluginVersion", "NewerVersionAvailable", "OldTargetApi", "MonochromeLauncherIcon") }
}

/** Copies the packed course (mobile/EDITIONS.md) to where Android expects files for an app, in a folder called inside. */
@DisableCachingByDefault(because = "It only copies files")
abstract class CopyInside : DefaultTask() {
    @get:Internal abstract val from: DirectoryProperty
    @get:InputFiles @get:PathSensitive(PathSensitivity.RELATIVE) val files: FileTree get() = from.asFileTree
    @get:Input abstract val only: ListProperty<String>
    @get:Input abstract val without: ListProperty<String>
    @get:OutputDirectory abstract val to: DirectoryProperty
    @get:Inject abstract val fs: FileSystemOperations

    @TaskAction fun copy() {
        val list = from.file("files.json").get().asFile
        if (!list.exists()) throw GradleException("The course isn't packed yet, so there's nothing to put inside Kakueki. Run \"node mobile/tools/pack.mjs\" first (add --no-voice for a small, quick one), then build again. Kakueki Lite doesn't need it.")
        @Suppress("UNCHECKED_CAST") val inside = groovy.json.JsonSlurper().parse(list) as Map<String, Any>
        @Suppress("UNCHECKED_CAST") val broken = (inside["files"] as List<Map<String, Any>>).filter { from.file(it["path"] as String).get().asFile.length() != (it["bytes"] as Number).toLong() }
        if (broken.isNotEmpty()) throw GradleException("The packed course is incomplete (${broken.take(3).joinToString { it["path"] as String }}). Run \"node mobile/tools/pack.mjs\" again.")
        if (inside["voice"] != true) logger.warn("This course was packed with --no-voice, so this build is only for testing.")
        fs.sync { from(this@CopyInside.from) { into("inside"); include(only.get()); exclude(without.get()) }; into(to) }
    }
}

androidComponents {
    // Google says that apps made for anything older shouldn't have this permission, because they don't need it.
    if (target >= 37) onVariants { it.sources.manifests.addStaticManifestFile("src/home/AndroidManifest.xml") }
    beforeVariants { if (assetPack) it.enable = it.productFlavors.containsAll(listOf("edition" to "full", "store" to "google")) }
    onVariants(selector().withFlavor("edition" to "full")) { v ->
        val copy = tasks.register<CopyInside>("copyInside${v.name.replaceFirstChar(Char::uppercase)}") { from = file("../../build/inside"); if (assetPack) without = big }
        v.sources.assets!!.addGeneratedSourceDirectory(copy, CopyInside::to)
    }
}
if (assetPack) {
    val fill = tasks.register<CopyInside>("fillPack") { from = file("../../build/inside"); only = big; to = file("../big/src/main/assets") }
    tasks.configureEach { if (name.startsWith("assetPack") && name.endsWith("PreBundleTask")) dependsOn(fill) }
}

dependencyLocking { lockAllConfigurations() }

dependencies {
    implementation("androidx.activity:activity:1.13.1")
    implementation("androidx.webkit:webkit:1.18.0")
    implementation("com.journeyapps:zxing-android-embedded:4.3.0")
    implementation("com.google.zxing:core:3.6.0")
    testImplementation("junit:junit:4.13.2")
}
