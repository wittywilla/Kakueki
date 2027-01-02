// The recorded voice and sound-by-sound listening, for Google Play only. app/build.gradle.kts copies them in. They arrive with the app, and the app finds them as if they were its own.
plugins { id("com.android.asset-pack") }

assetPack {
    packName = "big"
    dynamicDelivery { deliveryType = "install-time" }
}
