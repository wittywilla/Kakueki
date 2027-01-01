plugins { id("com.android.application") }

android {
    namespace = "app.kakueki.client"
    compileSdk { version = release(37) }

    defaultConfig {
        applicationId = "app.kakueki.client"
        minSdk = 26
        // 37 adds a permission for reaching the home network, so read docs/MOBILE.md before raising this.
        targetSdk = 36
        versionCode = 2
        versionName = "0.1.1"
    }

    // The same app twice: Google Play has its own rules about donations, so each build says where it came from. client/stores.js reads it.
    flavorDimensions += "store"
    productFlavors {
        for (store in listOf("github", "google")) create(store) { dimension = "store"; buildConfigField("String", "STORE", "\"$store\"") }
    }

    buildFeatures { buildConfig = true }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    sourceSets["main"].assets.directories += "../../shared"
    dependenciesInfo { includeInApk = false } // that block is encrypted for Google, so nobody else can check it
    lint { warningsAsErrors = true; disable += listOf("GradleDependency", "AndroidGradlePluginVersion", "NewerVersionAvailable", "OldTargetApi", "MonochromeLauncherIcon") }
}

dependencyLocking { lockAllConfigurations() }

dependencies {
    implementation("androidx.activity:activity:1.13.1")
    implementation("com.journeyapps:zxing-android-embedded:4.3.0")
    implementation("com.google.zxing:core:3.6.0")
    testImplementation("junit:junit:4.13.2")
}
