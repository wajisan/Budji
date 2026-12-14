import java.util.Properties

plugins {
    id("com.android.application")
}

val version = Properties().apply { rootProject.file("version.properties").inputStream().use { load(it) } }

// Java seul, aucune dépendance : l’APK reste minuscule et démarre vite.
android {
    namespace = "fr.wajitech.budji"
    compileSdk = 36

    defaultConfig {
        applicationId = "fr.wajitech.budji"
        minSdk = 30
        targetSdk = 36
        versionCode = version.getProperty("versionCode").toInt()
        versionName = version.getProperty("versionName")
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
