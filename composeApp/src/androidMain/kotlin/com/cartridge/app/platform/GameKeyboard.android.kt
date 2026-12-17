package com.cartridge.app.platform

import android.webkit.WebView
import java.lang.ref.WeakReference

actual object GameKeyboard {
    private var ref: WeakReference<WebView>? = null

    fun attach(view: WebView) {
        ref = WeakReference(view)
    }

    fun detach(view: WebView) {
        if (ref?.get() === view) ref = null
    }

    actual fun send(key: String, down: Boolean) {
        val view = ref?.get() ?: return
        view.evaluateJavascript(keyEventJs(key, down) ?: return, null)
    }
}
