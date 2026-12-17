@file:OptIn(kotlin.experimental.ExperimentalNativeApi::class)

package com.cartridge.app.platform

import platform.Foundation.NSUserDefaults

actual object KeyValueStore {
    private val defaults = NSUserDefaults.standardUserDefaults

    actual fun getString(key: String): String? = defaults.stringForKey(key)

    actual fun putString(key: String, value: String) {
        defaults.setObject(value, key)
    }

    actual fun remove(key: String) {
        defaults.removeObjectForKey(key)
    }
}

// Store builds only use the API URL published in Pages config.json. The Simulator shares
// the Mac's network, so debug builds also try the local backend.
actual fun apiBaseUrls(): List<String> =
    if (kotlin.native.Platform.isDebugBinary) listOf("http://127.0.0.1:8123") else emptyList()
