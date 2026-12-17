@file:OptIn(kotlin.experimental.ExperimentalNativeApi::class)

package com.cartridge.app.platform

import platform.WebKit.WKWebView
import kotlin.native.ref.WeakReference

actual object GameKeyboard {
    private var ref: WeakReference<WKWebView>? = null

    fun attach(view: WKWebView) {
        ref = WeakReference(view)
    }

    fun detach(view: WKWebView) {
        if (ref?.get() === view) ref = null
    }

    actual fun send(key: String, down: Boolean) {
        val view = ref?.get() ?: return
        view.evaluateJavaScript(keyEventJs(key, down) ?: return, completionHandler = null)
    }
}
