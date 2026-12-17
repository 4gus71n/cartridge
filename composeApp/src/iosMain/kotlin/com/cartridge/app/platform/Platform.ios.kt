@file:OptIn(kotlinx.cinterop.ExperimentalForeignApi::class)

package com.cartridge.app.platform

import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.remember
import platform.Foundation.NSSelectorFromString
import platform.Foundation.NSURL
import platform.UIKit.UIActivityViewController
import platform.UIKit.UIApplication
import platform.UIKit.UIInterfaceOrientationMask
import platform.UIKit.UIInterfaceOrientationMaskAllButUpsideDown
import platform.UIKit.UIInterfaceOrientationMaskLandscape
import platform.UIKit.UIInterfaceOrientationMaskPortrait
import platform.UIKit.UIWindowScene
import platform.UIKit.UIWindowSceneGeometryPreferencesIOS

@Composable
actual fun PlatformBackHandler(enabled: Boolean, onBack: () -> Unit) {
    // No system back on iOS: every overlay has its own close button.
}

@Composable
actual fun SystemBarsEffect(immersive: Boolean) {
    DisposableEffect(immersive) {
        UIApplication.sharedApplication.idleTimerDisabled = immersive // keep the screen on while playing
        onDispose { UIApplication.sharedApplication.idleTimerDisabled = false }
    }
}

/** Read by the Swift AppDelegate (application(_:supportedInterfaceOrientationsFor:)). */
var supportedOrientationMask: UIInterfaceOrientationMask = UIInterfaceOrientationMaskPortrait
    private set

@Composable
actual fun LockOrientation(mode: OrientationMode) {
    DisposableEffect(mode) {
        supportedOrientationMask = when (mode) {
            OrientationMode.PORTRAIT -> UIInterfaceOrientationMaskPortrait
            OrientationMode.LANDSCAPE -> UIInterfaceOrientationMaskLandscape
            OrientationMode.ANY -> UIInterfaceOrientationMaskAllButUpsideDown
        }
        val scene = UIApplication.sharedApplication.connectedScenes.firstOrNull() as? UIWindowScene
        // setNeedsUpdateOfSupportedInterfaceOrientations (iOS 16) isn't in Kotlin's UIKit bindings.
        scene?.keyWindow?.rootViewController
            ?.performSelector(NSSelectorFromString("setNeedsUpdateOfSupportedInterfaceOrientations"))
        scene?.requestGeometryUpdateWithPreferences(
            UIWindowSceneGeometryPreferencesIOS(supportedOrientationMask),
            errorHandler = null,
        )
        onDispose { }
    }
}

private fun topViewController() =
    (UIApplication.sharedApplication.connectedScenes.firstOrNull() as? UIWindowScene)
        ?.keyWindow?.rootViewController?.let { root ->
            generateSequence(root) { it.presentedViewController }.last()
        }

@Composable
actual fun rememberSharer(): (String) -> Unit = remember {
    { text ->
        val controller = UIActivityViewController(activityItems = listOf(text), applicationActivities = null)
        topViewController()?.presentViewController(controller, animated = true, completion = null)
    }
}

@Composable
actual fun rememberUrlOpener(): (String) -> Unit = remember {
    { url ->
        NSURL.URLWithString(url)?.let {
            UIApplication.sharedApplication.openURL(it, options = emptyMap<Any?, Any>(), completionHandler = null)
        }
    }
}
