package com.cartridge.app.platform

import kotlin.test.Test
import kotlin.test.assertEquals

/** Runs against the real NSUserDefaults suite (simulator), the store behind the iOS bridge. */
class GameSaveStoreIosTest {
    @Test
    fun keysSeeFreshWritesAndRemovals() {
        val slug = "test-keys"
        GameSaveStore.clear(slug)
        GameBridgeCore.set(slug, "ls:a", "1")
        GameBridgeCore.set(slug, "kv:b", "2")
        assertEquals(listOf("kv:b", "ls:a"), GameSaveStore.keys(slug))
        GameBridgeCore.remove(slug, "ls:a")
        assertEquals(listOf("kv:b"), GameSaveStore.keys(slug))
        GameSaveStore.clear(slug)
        assertEquals(emptyList(), GameSaveStore.keys(slug))
    }
}
