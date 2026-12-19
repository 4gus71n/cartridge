package com.cartridge.app

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

/** Universal links: `https://4gus71n.github.io/cartridge-games/<slug>/` opens that game's card. */
object DeepLink {
    /** Game waiting to be shown; FeedScreen consumes it (also set before the UI exists on a cold start). */
    var pendingSlug by mutableStateOf<String?>(null)

    fun open(url: String) {
        slugOf(url)?.let { pendingSlug = it }
    }

    fun slugOf(url: String): String? =
        Regex("^https://4gus71n\\.github\\.io/cartridge-games/([a-z0-9-]+)(/(index\\.html)?)?([?#].*)?$")
            .find(url)?.groupValues?.get(1)
}
